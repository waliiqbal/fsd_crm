import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { monthOf, today } from '../common/dates.js';
import { Customer, Plot, PlotSale, PlotSlip } from './plots.schemas.js';
import { emptySummary, monthSummary, type LiveSlip, type MonthSummary } from './schedule.js';

@Injectable()
export class DashboardService {
  constructor(
    @InjectModel(PlotSale.name) private readonly sales: Model<PlotSale>,
    @InjectModel(PlotSlip.name) private readonly slips: Model<PlotSlip>,
    @InjectModel(Plot.name) private readonly plots: Model<Plot>,
    @InjectModel(Customer.name) private readonly customers: Model<Customer>,
  ) {}

  async month(month = monthOf(today())) {
    const [sales, slips] = await Promise.all([
      this.sales.find().lean(),
      this.slips.find({ live: true }).select('-_id saleId kind month amount paidOn status').lean(),
    ]);
    const slipsBySale = new Map<string, LiveSlip[]>();
    for (const slip of slips) {
      const key = String(slip.saleId);
      const list = slipsBySale.get(key);
      if (list) list.push(slip);
      else slipsBySale.set(key, [slip]);
    }

    const totals = emptySummary();
    const plotCounts = { thisMonth: 0, carryForward: 0, received: 0, pending: 0, remaining: 0 };
    const owing: { sale: (typeof sales)[number]; summary: MonthSummary }[] = [];
    for (const sale of sales) {
      const summary = monthSummary(sale, slipsBySale.get(String(sale._id)) ?? [], month);
      for (const key of Object.keys(totals) as (keyof MonthSummary)[]) totals[key] += summary[key];
      for (const key of Object.keys(plotCounts) as (keyof typeof plotCounts)[]) if (summary[key]) plotCounts[key] += 1;
      if (summary.remaining) owing.push({ sale, summary });
    }

    const [plots, customers] = await Promise.all([
      this.plots.find({ _id: { $in: owing.map(({ sale }) => sale.plotId) } }).select('code').lean(),
      this.customers.find({ _id: { $in: owing.map(({ sale }) => sale.customerId) } }).select('name phone').lean(),
    ]);
    const plotById = new Map(plots.map((plot) => [String(plot._id), plot]));
    const customerById = new Map(customers.map((customer) => [String(customer._id), customer]));
    return {
      month,
      totals,
      plotCounts,
      owing: owing
        .sort((a, b) => b.summary.remaining - a.summary.remaining)
        .map(({ sale, summary }) => {
          const customer = customerById.get(String(sale.customerId))!;
          return {
            saleId: String(sale._id),
            plotCode: plotById.get(String(sale.plotId))!.code,
            customer: { id: String(customer._id), name: customer.name, phone: customer.phone },
            thisMonth: summary.remainingThisMonth,
            carryForward: summary.remainingCarryForward,
            total: summary.remaining,
          };
        }),
    };
  }
}
