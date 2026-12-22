import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { monthOf, today } from '../common/dates.js';
import { paginate } from './paging.js';
import { CustomerDto, CustomerListQuery } from './plots.dto.js';
import { Customer, Plot, PlotSale } from './plots.schemas.js';
import { PlotsService } from './plots.service.js';
import { progressOf } from './schedule.js';
import { matcher } from './search.js';
import { SlipsService } from './slips.service.js';

const NO_SLIPS = { paidCount: 0, pendingCount: 0, paidAmount: 0, pendingAmount: 0, collectedBeforeThisMonth: 0 };

@Injectable()
export class CustomersService {
  constructor(
    @InjectModel(Customer.name) private readonly customers: Model<Customer>,
    @InjectModel(PlotSale.name) private readonly sales: Model<PlotSale>,
    @InjectModel(Plot.name) private readonly plots: Model<Plot>,
    private readonly plotsService: PlotsService,
    private readonly slips: SlipsService,
  ) {}

  async list(query: CustomerListQuery) {
    const [customers, sales] = await Promise.all([
      this.customers.find().sort({ name: 1 }).lean(),
      this.salesWithProgress({}),
    ]);
    const matches = matcher(query.q);
    const rows = customers
      .map((customer) => {
        const own = sales.filter((sale) => sale.customerId === String(customer._id));
        return {
          id: String(customer._id),
          name: customer.name,
          fatherName: customer.fatherName,
          phone: customer.phone,
          cnic: customer.cnic,
          plots: own.map((sale) => sale.plot.code),
          remainingAmount: own.reduce((sum, sale) => sum + sale.progress.remainingAmount, 0),
        };
      })
      .filter((row) => matches([row.name, row.fatherName, ...row.plots], [row.phone, row.cnic]));
    return paginate(rows, query.page);
  }

  async get(id: Types.ObjectId) {
    const customer = await this.customers.findById(id).lean();
    if (!customer) throw new NotFoundException('Customer not found');
    const [sales, slips] = await Promise.all([this.salesWithProgress({ customerId: id }), this.slips.forCustomer(id)]);
    const sum = (field: 'total' | 'paidAmount' | 'pendingAmount' | 'remainingAmount') =>
      sales.reduce((total, sale) => total + sale.progress[field], 0);
    return {
      id: String(customer._id),
      name: customer.name,
      fatherName: customer.fatherName,
      cnic: customer.cnic,
      phone: customer.phone,
      address: customer.address,
      totals: { total: sum('total'), paid: sum('paidAmount'), pending: sum('pendingAmount'), remaining: sum('remainingAmount') },
      sales,
      slips,
    };
  }

  async update(id: Types.ObjectId, dto: CustomerDto) {
    const { name, phone, fatherName, cnic, address } = dto;
    const optional = Object.entries({ fatherName, cnic, address });
    const result = await this.customers.updateOne(
      { _id: id },
      {
        $set: { name, phone, ...Object.fromEntries(optional.filter(([, value]) => value)) },
        $unset: Object.fromEntries(optional.filter(([, value]) => !value).map(([field]) => [field, 1])),
      },
    );
    if (!result.matchedCount) throw new NotFoundException('Customer not found');
  }

  private async salesWithProgress(filter: { customerId?: Types.ObjectId }) {
    const sales = await this.sales.find(filter).sort({ saleDate: 1 }).lean();
    const [plots, totals] = await Promise.all([
      this.plots.find({ _id: { $in: sales.map((sale) => sale.plotId) } }).lean(),
      this.plotsService.totalsBySale({ saleId: { $in: sales.map((sale) => sale._id) } }),
    ]);
    const plotById = new Map(plots.map((plot) => [String(plot._id), plot]));
    const currentMonth = monthOf(today());
    return sales.map((sale) => {
      const { code, phase, type, plotNo, area } = plotById.get(String(sale.plotId))!;
      return {
        id: String(sale._id),
        customerId: String(sale.customerId),
        saleDate: sale.saleDate,
        monthlyInstallment: sale.monthlyInstallment,
        plot: { code, phase, type, plotNo, area },
        progress: progressOf(sale, totals.get(String(sale._id)) ?? NO_SLIPS, currentMonth),
      };
    });
  }
}
