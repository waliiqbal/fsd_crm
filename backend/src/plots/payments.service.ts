import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types, type ClientSession } from 'mongoose';
import { isOwner } from '../auth/access.decorators.js';
import { today } from '../common/dates.js';
import { DatabaseService } from '../database/database.service.js';
import { FilesService } from '../files/files.service.js';
import type { UserDocument } from '../users/user.schema.js';
import { CollectAdvanceDto, CollectInstallmentsDto, UpdatePaymentDto } from './plots.dto.js';
import { PlotPayment, PlotSale, PlotSlip, type PaymentKind, type PaymentMethod, type PlotSaleDocument } from './plots.schemas.js';
import { unpaidMonths } from './schedule.js';

const SLIP_SERIES = 'plotSlip';

interface NewPayment {
  kind: PaymentKind;
  /** One slip is made for each entry; the advance has a single one without a month. */
  slips: { month: string | null; amount: number }[];
  paidOn: string;
  method: PaymentMethod;
  tid?: string;
  screenshotId?: string;
}

@Injectable()
export class PaymentsService {
  constructor(
    @InjectModel(PlotPayment.name) private readonly payments: Model<PlotPayment>,
    @InjectModel(PlotSlip.name) private readonly slips: Model<PlotSlip>,
    @InjectModel(PlotSale.name) private readonly sales: Model<PlotSale>,
    private readonly database: DatabaseService,
    private readonly files: FilesService,
  ) {}

  async collectInstallments(saleId: Types.ObjectId, dto: CollectInstallmentsDto, user: UserDocument) {
    await this.checkScreenshot(dto.screenshotId);
    return this.database.transaction(async (session) => {
      const sale = await this.lockSale(saleId, session);
      const live = await this.slips.find({ saleId, live: true }).session(session).lean();
      const oldest = unpaidMonths(sale, live).slice(0, dto.months.length);
      if (oldest.join() !== dto.months.join()) {
        throw new ConflictException('The unpaid installments have changed. Refresh the page and try again');
      }
      const slips = oldest.map((month) => ({ month, amount: sale.monthlyInstallment }));
      return this.record(sale, { ...dto, kind: 'installment', slips }, user, session);
    });
  }

  async collectAdvance(saleId: Types.ObjectId, dto: CollectAdvanceDto, user: UserDocument) {
    await this.checkScreenshot(dto.screenshotId);
    return this.database.transaction(async (session) => {
      const sale = await this.lockSale(saleId, session);
      if (!sale.advance) throw new BadRequestException('This sale has no advance');
      if (await this.slips.exists({ saleId, kind: 'advance', live: true }).session(session)) {
        throw new ConflictException('The advance is already collected');
      }
      return this.record(sale, { ...dto, kind: 'advance', slips: [{ month: null, amount: sale.advance }] }, user, session);
    });
  }

  /** Saves the payment and its slips. The caller holds the sale's lock. */
  async record(sale: PlotSaleDocument, input: NewPayment, user: UserDocument, session: ClientSession): Promise<{ paymentId: string }> {
    if (input.paidOn > today()) throw new BadRequestException('The payment date cannot be in the future');
    if (input.paidOn < sale.saleDate) throw new BadRequestException('The payment date cannot be before the sale date');
    // Money in the owner's own hand needs no checking, so only the owner can say so.
    if (input.method === 'cash' && !isOwner(user)) throw new ForbiddenException('Only the owner can record cash to owner');

    const decision =
      input.method === 'cash'
        ? { status: 'approved' as const, decidedBy: user._id, decidedAt: new Date() }
        : { status: 'pending' as const };
    const common = {
      saleId: sale._id, customerId: sale.customerId, kind: input.kind, paidOn: input.paidOn, takenBy: user._id, ...decision,
    };
    const [payment] = await this.payments.create(
      [{
        ...common,
        months: input.slips.flatMap((slip) => slip.month ?? []),
        amount: input.slips.reduce((sum, slip) => sum + slip.amount, 0),
        method: input.method,
        tid: input.method === 'tid' ? input.tid : undefined,
        screenshotId: input.screenshotId,
      }],
      { session },
    );
    const firstNo = await this.database.nextNumbers(SLIP_SERIES, input.slips.length, session);
    await this.slips.insertMany(
      input.slips.map((slip, index) => ({ ...common, ...slip, paymentId: payment._id, slipNo: firstNo + index })),
      { session },
    );
    await this.refreshSaleStatus(sale._id, session);
    return { paymentId: String(payment._id) };
  }

  approve(id: Types.ObjectId, user: UserDocument) {
    return this.decide(id, user, { status: 'approved' });
  }

  reject(id: Types.ObjectId, reason: string, user: UserDocument) {
    return this.decide(id, user, { status: 'rejected', live: false, rejectReason: reason });
  }

  /** Staff may add the transaction ID after handing over the slip, until the owner decides. */
  async update(id: Types.ObjectId, dto: UpdatePaymentDto) {
    await this.checkScreenshot(dto.screenshotId);
    const changes = Object.fromEntries(Object.entries(dto).filter(([, value]) => value !== undefined));
    if (!Object.keys(changes).length) throw new BadRequestException('Enter the transaction ID or choose a screenshot');
    const updated = await this.payments.findOneAndUpdate({ _id: id, status: 'pending', method: 'tid' }, { $set: changes });
    if (!updated) throw await this.notPending(id);
  }

  async lockSale(id: Types.ObjectId, session: ClientSession): Promise<PlotSaleDocument> {
    const sale = await this.sales.findOneAndUpdate({ _id: id }, { $inc: { revision: 1 } }, { session, returnDocument: 'after' });
    if (!sale) throw new NotFoundException('Sale not found');
    return sale;
  }

  async refreshSaleStatus(saleId: Types.ObjectId, session: ClientSession) {
    const [sale, [approved]] = [
      await this.sales.findById(saleId).session(session),
      await this.slips
        .aggregate<{ total: number }>([
          { $match: { saleId, status: 'approved' } },
          { $group: { _id: null, total: { $sum: '$amount' } } },
        ])
        .session(session),
    ];
    const status = (approved?.total ?? 0) >= sale!.installmentTotal ? 'completed' : 'active';
    if (sale!.status !== status) await this.sales.updateOne({ _id: saleId }, { $set: { status } }, { session });
  }

  private decide(
    id: Types.ObjectId,
    user: UserDocument,
    outcome: { status: 'approved' } | { status: 'rejected'; live: false; rejectReason: string },
  ) {
    const change = { $set: { ...outcome, decidedBy: user._id, decidedAt: new Date() } };
    return this.database.transaction(async (session) => {
      const payment = await this.payments.findOneAndUpdate({ _id: id, status: 'pending' }, change, { session });
      if (!payment) throw await this.notPending(id);
      await this.lockSale(payment.saleId, session);
      await this.slips.updateMany({ paymentId: id }, change, { session });
      await this.refreshSaleStatus(payment.saleId, session);
    });
  }

  private async notPending(id: Types.ObjectId) {
    const payment = await this.payments.findById(id).lean();
    return payment
      ? new ConflictException(`This payment is already ${payment.status}`)
      : new NotFoundException('Payment not found');
  }

  private checkScreenshot(id?: string) {
    return this.files.assertUsable(id ? [id] : [], 'plots');
  }
}
