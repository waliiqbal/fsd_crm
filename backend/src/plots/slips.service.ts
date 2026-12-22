import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types, type QueryFilter } from 'mongoose';
import { monthsBetween } from '../common/dates.js';
import type { StoredFile } from '../files/file.schema.js';
import type { User } from '../users/user.schema.js';
import { paginate } from './paging.js';
import { SlipListQuery } from './plots.dto.js';
import { Customer, Plot, PlotPayment, PlotSale, PlotSlip } from './plots.schemas.js';
import { matcher } from './search.js';

type WithId<T> = T & { _id: Types.ObjectId };
type SaleWithPlot = WithId<Omit<PlotSale, 'plotId'>> & { plotId: WithId<Plot> };
interface Populated {
  saleId: SaleWithPlot;
  customerId: WithId<Customer>;
  takenBy: WithId<User> | null;
  decidedBy?: WithId<User> | null;
}

const SALE_WITH_PLOT = { path: 'saleId', populate: { path: 'plotId' } };
const PEOPLE = [{ path: 'takenBy', select: 'name' }, { path: 'decidedBy', select: 'name' }];

const plotOf = (sale: SaleWithPlot) => {
  const { code, phase, type, plotNo, area } = sale.plotId;
  return { code, phase, type, plotNo, area };
};

@Injectable()
export class SlipsService {
  constructor(
    @InjectModel(PlotSlip.name) private readonly slips: Model<PlotSlip>,
    @InjectModel(PlotPayment.name) private readonly payments: Model<PlotPayment>,
  ) {}

  /** `month` means the installment's month; an advance belongs to the month it was paid in. */
  async list(query: SlipListQuery) {
    const filter: QueryFilter<PlotSlip> = {};
    if (query.status) filter.status = query.status;
    if (query.month) {
      filter.$or = [{ month: query.month }, { kind: 'advance', paidOn: { $gte: `${query.month}-01`, $lte: `${query.month}-31` } }];
    }
    const matches = matcher(query.q);
    const rows = (await this.find(filter)).filter((slip) =>
      matches([slip.plot.code, slip.customer.name, String(slip.slipNo)], [slip.customer.phone]),
    );
    return { ...paginate(rows, query.page), amount: rows.reduce((sum, slip) => sum + slip.amount, 0) };
  }

  forSale(saleId: Types.ObjectId) {
    return this.find({ saleId });
  }

  forCustomer(customerId: Types.ObjectId) {
    return this.find({ customerId });
  }

  /** Payments waiting for the owner, oldest first. */
  pendingPayments() {
    return this.findPayments({ status: 'pending' }, 1);
  }

  /** Payments the owner sent back to this staff member lately and that are not collected again yet, newest first. */
  async rejectedPayments(takenBy: Types.ObjectId) {
    const twoWeeksAgo = new Date(Date.now() - 14 * 86_400_000);
    const payments = await this.findPayments({ status: 'rejected', takenBy, decidedAt: { $gte: twoWeeksAgo } }, -1);
    const live = await this.slips
      .find({ saleId: { $in: payments.map((payment) => payment.saleId) }, live: true })
      .select('saleId month')
      .lean();
    const collected = new Set(live.map((slip) => `${slip.saleId} ${slip.month}`));
    return payments.filter((payment) => {
      const months = payment.kind === 'advance' ? [null] : payment.months;
      return months.some((month) => !collected.has(`${payment.saleId} ${month}`));
    });
  }

  async printBySlip(id: Types.ObjectId) {
    return this.print({ _id: id });
  }

  async printByPayment(paymentId: Types.ObjectId) {
    return this.print({ paymentId });
  }

  /** What is printed. It has no status: that is only for the CRM. */
  private async print(filter: QueryFilter<PlotSlip>) {
    const slips = await this.slips
      .find(filter)
      .sort({ slipNo: 1 })
      .populate([SALE_WITH_PLOT, { path: 'customerId' }, ...PEOPLE])
      .lean<(WithId<Omit<PlotSlip, keyof Populated>> & Populated)[]>();
    if (!slips.length) throw new NotFoundException('Slip not found');
    if (slips.some((slip) => !slip.live)) throw new ConflictException('This slip was rejected, so it cannot be printed');
    return slips.map((slip) => ({
      id: String(slip._id),
      slipNo: slip.slipNo,
      kind: slip.kind,
      month: slip.month,
      installmentNo: slip.month ? monthsBetween(slip.saleId.firstMonth, slip.month) + 1 : null,
      installmentCount: slip.saleId.installmentCount,
      amount: slip.amount,
      paidOn: slip.paidOn,
      plot: plotOf(slip.saleId),
      customer: { name: slip.customerId.name, fatherName: slip.customerId.fatherName, address: slip.customerId.address },
      takenBy: slip.takenBy?.name ?? '',
    }));
  }

  private async find(filter: QueryFilter<PlotSlip>) {
    const slips = await this.slips
      .find(filter)
      .sort({ slipNo: -1 })
      .populate([SALE_WITH_PLOT, { path: 'customerId' }, ...PEOPLE])
      .lean<(WithId<Omit<PlotSlip, keyof Populated>> & Populated)[]>();
    return slips.map((slip) => ({
      id: String(slip._id),
      paymentId: String(slip.paymentId),
      saleId: String(slip.saleId._id),
      slipNo: slip.slipNo,
      kind: slip.kind,
      month: slip.month,
      amount: slip.amount,
      paidOn: slip.paidOn,
      status: slip.status,
      rejectReason: slip.rejectReason,
      plot: plotOf(slip.saleId),
      customer: { id: String(slip.customerId._id), name: slip.customerId.name, phone: slip.customerId.phone },
      takenBy: slip.takenBy?.name ?? '',
      decidedBy: slip.decidedBy?.name,
      decidedAt: slip.decidedAt,
    }));
  }

  private async findPayments(filter: QueryFilter<PlotPayment>, order: 1 | -1) {
    type Row = WithId<Omit<PlotPayment, keyof Populated | 'screenshotId'>> & Populated & { screenshotId?: WithId<StoredFile> };
    const payments = await this.payments
      .find(filter)
      .sort({ createdAt: order })
      .populate([SALE_WITH_PLOT, { path: 'customerId' }, { path: 'screenshotId', select: 'name' }, ...PEOPLE])
      .lean<Row[]>();
    return payments.map((payment) => ({
      id: String(payment._id),
      saleId: String(payment.saleId._id),
      kind: payment.kind,
      months: payment.months,
      amount: payment.amount,
      paidOn: payment.paidOn,
      method: payment.method,
      tid: payment.tid,
      screenshot: payment.screenshotId ? { id: String(payment.screenshotId._id), name: payment.screenshotId.name } : null,
      status: payment.status,
      rejectReason: payment.rejectReason,
      plot: plotOf(payment.saleId),
      customer: { id: String(payment.customerId._id), name: payment.customerId.name, phone: payment.customerId.phone },
      takenBy: payment.takenBy?.name ?? '',
    }));
  }
}
