import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types, type ClientSession } from 'mongoose';
import { monthOf, today } from '../common/dates.js';
import { paginate } from './paging.js';
import { AddPlotsDto, PlotListQuery } from './plots.dto.js';
import { Customer, Plot, PlotSale, PlotSlip, type PlotDocument, type PlotType } from './plots.schemas.js';
import { progressOf, type SlipTotals } from './schedule.js';
import { matcher } from './search.js';

export interface PlotIdentity {
  phase: number;
  type: PlotType;
  plotNo: string;
}

const MAX_RANGE = 1000;

export const plotCode = ({ phase, type, plotNo }: PlotIdentity): string =>
  `P${phase}-${type === 'shop' ? 'S' : ''}${plotNo}`;

const NO_SLIPS: SlipTotals = { paidCount: 0, pendingCount: 0, paidAmount: 0, pendingAmount: 0, collectedBeforeThisMonth: 0 };

@Injectable()
export class PlotsService {
  constructor(
    @InjectModel(Plot.name) private readonly plots: Model<Plot>,
    @InjectModel(PlotSale.name) private readonly sales: Model<PlotSale>,
    @InjectModel(Customer.name) private readonly customers: Model<Customer>,
    @InjectModel(PlotSlip.name) private readonly slips: Model<PlotSlip>,
  ) {}

  async list(query: PlotListQuery) {
    const [plots, sales, customers, totals] = await Promise.all([
      this.plots.find(query.phase ? { phase: Number(query.phase) } : {}).lean(),
      this.sales.find({ holdsPlot: true }).lean(),
      this.customers.find().lean(),
      this.totalsBySale(),
    ]);
    const saleByPlot = new Map(sales.map((sale) => [String(sale.plotId), sale]));
    const customerById = new Map(customers.map((customer) => [String(customer._id), customer]));
    const currentMonth = monthOf(today());
    const matches = matcher(query.q);

    const rows = plots
      .map((plot) => {
        const sale = saleByPlot.get(String(plot._id));
        const customer = sale && customerById.get(String(sale.customerId));
        return {
          id: String(plot._id),
          code: plot.code,
          phase: plot.phase,
          type: plot.type,
          plotNo: plot.plotNo,
          area: plot.area,
          price: plot.price,
          status: plot.status,
          sale: sale && customer
            ? {
                id: String(sale._id),
                customer: { id: String(customer._id), name: customer.name, phone: customer.phone },
                progress: progressOf(sale, totals.get(String(sale._id)) ?? NO_SLIPS, currentMonth),
              }
            : null,
        };
      })
      .filter((row) => matches([row.code, row.plotNo, row.sale?.customer.name], [row.sale?.customer.phone]));

    const counts = {
      all: rows.length,
      sold: rows.filter((row) => row.status === 'sold').length,
      available: rows.filter((row) => row.status === 'available').length,
      late: rows.filter((row) => row.sale && row.sale.progress.overdueCount > 0).length,
    };
    const shown = rows
      .filter((row) => !query.show || (query.show === 'late' ? row.sale && row.sale.progress.overdueCount > 0 : row.status === query.show))
      .sort((a, b) => a.code.localeCompare(b.code, 'en', { numeric: true }));
    return { ...paginate(shown, query.page), counts };
  }

  async add(dto: AddPlotsDto) {
    const numbers = this.plotNumbers(dto);
    const result = await this.plots.bulkWrite(
      numbers.map((plotNo) => {
        const plot = { phase: dto.phase, type: dto.type, plotNo };
        const code = plotCode(plot);
        return {
          updateOne: {
            filter: { code },
            update: { $setOnInsert: { ...plot, code, area: dto.area, price: dto.price, status: 'available' as const } },
            upsert: true,
          },
        };
      }),
    );
    return { added: result.upsertedCount, alreadyThere: numbers.length - result.upsertedCount };
  }

  async remove(id: Types.ObjectId) {
    const removed = await this.plots.findOneAndDelete({ _id: id, status: 'available' });
    if (removed) return;
    if (await this.plots.exists({ _id: id })) throw new ConflictException('A sold plot cannot be removed');
    throw new NotFoundException('Plot not found');
  }

  /** Marks the plot as sold, adding it to the CRM first when it is new. Fails when it is already sold. */
  async claim(identity: PlotIdentity, details: { area?: string; price: number }, session: ClientSession): Promise<PlotDocument> {
    const code = plotCode(identity);
    const { phase, type, plotNo } = identity;
    await this.plots.updateOne(
      { code },
      { $setOnInsert: { phase, type, plotNo, status: 'available' } },
      { upsert: true, session },
    );
    const plot = await this.plots.findOneAndUpdate(
      { code, status: 'available' },
      { $set: { status: 'sold', area: details.area, price: details.price } },
      { session, returnDocument: 'after' },
    );
    if (!plot) throw new ConflictException(`${code} is already sold`);
    return plot;
  }

  async release(id: Types.ObjectId, session: ClientSession) {
    await this.plots.updateOne({ _id: id }, { $set: { status: 'available' } }, { session });
  }

  async totalsBySale(filter: { saleId?: { $in: Types.ObjectId[] } } = {}): Promise<Map<string, SlipTotals>> {
    const approved = { $eq: ['$status', 'approved'] };
    const installment = { $eq: ['$kind', 'installment'] };
    const count = (...conditions: object[]) => ({ $sum: { $cond: [{ $and: conditions }, 1, 0] } });
    const amount = (condition: object) => ({ $sum: { $cond: [condition, '$amount', 0] } });
    const groups = await this.slips.aggregate<SlipTotals & { _id: Types.ObjectId }>([
      { $match: { ...filter, live: true } },
      {
        $group: {
          _id: '$saleId',
          paidCount: count(approved, installment),
          pendingCount: count({ $not: [approved] }, installment),
          paidAmount: amount(approved),
          pendingAmount: amount({ $not: [approved] }),
          collectedBeforeThisMonth: count(installment, { $lt: ['$month', monthOf(today())] }),
        },
      },
    ]);
    return new Map(groups.map((group) => [String(group._id), group]));
  }

  private plotNumbers(dto: AddPlotsDto): string[] {
    if (!dto.to) return [dto.from];
    if (!/^\d+$/.test(dto.from)) throw new BadRequestException('For a range, both numbers must be plain numbers');
    const from = Number(dto.from);
    const to = Number(dto.to);
    if (to < from) throw new BadRequestException('The last number must be bigger than the first');
    if (to - from >= MAX_RANGE) throw new BadRequestException(`Add at most ${MAX_RANGE} plots at once`);
    return Array.from({ length: to - from + 1 }, (_, index) => String(from + index));
  }
}
