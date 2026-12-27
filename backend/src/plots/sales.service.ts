import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types, type ClientSession } from 'mongoose';
import { monthOf, today } from '../common/dates.js';
import { DatabaseService } from '../database/database.service.js';
import { StoredFile } from '../files/file.schema.js';
import { FilesService } from '../files/files.service.js';
import type { UserDocument } from '../users/user.schema.js';
import { PaymentsService } from './payments.service.js';
import { CreateSaleDto, UpdateSaleDto } from './plots.dto.js';
import { Customer, Plot, PlotSale, PlotSlip } from './plots.schemas.js';
import { plotCode, PlotsService } from './plots.service.js';
import { installmentTotal, khataRows, progressOf, scheduleMonths, slipTotals } from './schedule.js';
import { SlipsService } from './slips.service.js';

@Injectable()
export class SalesService {
  constructor(
    @InjectModel(PlotSale.name) private readonly sales: Model<PlotSale>,
    @InjectModel(Plot.name) private readonly plots: Model<Plot>,
    @InjectModel(Customer.name) private readonly customers: Model<Customer>,
    @InjectModel(PlotSlip.name) private readonly slipModel: Model<PlotSlip>,
    @InjectModel(StoredFile.name) private readonly fileModel: Model<StoredFile>,
    private readonly plotsService: PlotsService,
    private readonly payments: PaymentsService,
    private readonly slips: SlipsService,
    private readonly files: FilesService,
    private readonly database: DatabaseService,
  ) {}

  async create(dto: CreateSaleDto, user: UserDocument): Promise<{ saleId: string; advancePaymentId: string | null }> {
    if (Boolean(dto.customerId) === Boolean(dto.customer)) throw new BadRequestException('Choose a customer or enter a new one');
    this.checkDates(dto);
    const { screenshotId } = dto.advancePayment;
    await this.files.assertUsable([...dto.documentIds, ...(screenshotId ? [screenshotId] : [])], 'plots');

    return this.database.transaction(async (session) => {
      const plot = await this.plotsService.claim(dto, { area: dto.area, price: dto.actualPrice }, session);
      const customerId = await this.customerFor(dto, session);
      const [sale] = await this.sales.create(
        [{
          customerId,
          plotId: plot._id,
          saleDate: dto.saleDate,
          actualPrice: dto.actualPrice,
          advance: dto.advance,
          installmentCount: dto.installmentCount,
          monthlyInstallment: dto.monthlyInstallment,
          installmentTotal: installmentTotal(dto),
          firstMonth: dto.firstMonth,
          ledgerPage: dto.ledgerPage,
          reference: dto.reference,
          rate: dto.rate,
          extras: dto.extras,
          documentIds: dto.documentIds.map((id) => new Types.ObjectId(id)),
          createdBy: user._id,
        }],
        { session },
      );
      if (!dto.advance) return { saleId: String(sale._id), advancePaymentId: null };
      const { paymentId } = await this.payments.record(
        sale,
        { ...dto.advancePayment, kind: 'advance', paidOn: dto.saleDate, slips: [{ month: null, amount: dto.advance }] },
        user,
        session,
      );
      return { saleId: String(sale._id), advancePaymentId: paymentId };
    });
  }

  async get(id: Types.ObjectId) {
    const sale = await this.sales.findById(id).lean();
    if (!sale) throw new NotFoundException('Sale not found');
    const [plot, customer, slips, documents] = await Promise.all([
      this.plots.findById(sale.plotId).lean(),
      this.customers.findById(sale.customerId).lean(),
      this.slips.forSale(id),
      this.fileModel.find({ _id: { $in: sale.documentIds } }).select('name').lean(),
    ]);
    const currentMonth = monthOf(today());
    const live = slips.filter((slip) => slip.status !== 'rejected');
    const byMonth = new Map(live.map((slip) => [slip.month, slip]));
    return {
      id: String(sale._id),
      plot: { code: plot!.code, phase: plot!.phase, type: plot!.type, plotNo: plot!.plotNo, area: plot!.area },
      customer: {
        id: String(customer!._id), name: customer!.name, fatherName: customer!.fatherName,
        cnic: customer!.cnic, phone: customer!.phone, address: customer!.address,
      },
      saleDate: sale.saleDate,
      actualPrice: sale.actualPrice,
      advance: sale.advance,
      installmentCount: sale.installmentCount,
      monthlyInstallment: sale.monthlyInstallment,
      installmentTotal: sale.installmentTotal,
      firstMonth: sale.firstMonth,
      ledgerPage: sale.ledgerPage,
      reference: sale.reference,
      rate: sale.rate,
      extras: sale.extras,
      status: sale.status,
      progress: progressOf(sale, slipTotals(live, currentMonth), currentMonth),
      advanceDue: sale.advance > 0 && !byMonth.has(null),
      schedule: scheduleMonths(sale).map((month, index) => {
        const slip = byMonth.get(month);
        return {
          no: index + 1,
          month,
          amount: sale.monthlyInstallment,
          status: slip ? (slip.status === 'approved' ? 'paid' : 'pending') : month < currentMonth ? 'late' : 'unpaid',
          slipId: slip?.id ?? null,
          slipNo: slip?.slipNo ?? null,
          paidOn: slip?.paidOn ?? null,
        };
      }),
      slips,
      khata: khataRows(sale.installmentTotal, live),
      documents: documents.map((file) => ({ id: String(file._id), name: file.name })),
    };
  }

  /** Corrects a typing mistake. Anything already written on a customer's slip stays as it is. */
  async update(id: Types.ObjectId, dto: UpdateSaleDto) {
    this.checkDates(dto);
    await this.database.transaction(async (session) => {
      const sale = await this.payments.lockSale(id, session);
      const plot = (await this.plots.findById(sale.plotId).session(session))!;
      const live = await this.slipModel.find({ saleId: id, live: true }).select('kind').session(session).lean();

      const newPlot = plotCode(dto) !== plot.code;
      const planChanged =
        dto.installmentCount !== sale.installmentCount || dto.monthlyInstallment !== sale.monthlyInstallment || dto.firstMonth !== sale.firstMonth;
      if (live.length && (newPlot || dto.saleDate !== sale.saleDate)) {
        throw new ConflictException('Slips are already made for this sale, so the plot and sale date cannot change');
      }
      if (planChanged && live.some((slip) => slip.kind === 'installment')) {
        throw new ConflictException('Installments are already collected, so the installment plan cannot change');
      }
      if (dto.advance !== sale.advance && live.some((slip) => slip.kind === 'advance')) {
        throw new ConflictException('The advance is already collected, so it cannot change');
      }

      if (newPlot) {
        await this.plotsService.release(plot._id, session);
        sale.plotId = (await this.plotsService.claim(dto, { area: dto.area, price: dto.actualPrice }, session))._id;
      } else {
        plot.set({ area: dto.area, price: dto.actualPrice });
        await plot.save({ session });
      }
      sale.set({
        saleDate: dto.saleDate,
        actualPrice: dto.actualPrice,
        advance: dto.advance,
        installmentCount: dto.installmentCount,
        monthlyInstallment: dto.monthlyInstallment,
        installmentTotal: installmentTotal(dto),
        firstMonth: dto.firstMonth,
        ledgerPage: dto.ledgerPage || undefined,
        reference: dto.reference || undefined,
        rate: dto.rate,
        extras: dto.extras,
      });
      await sale.save({ session });
      await this.payments.refreshSaleStatus(id, session);
    });
  }

  async addDocuments(id: Types.ObjectId, documentIds: string[]) {
    await this.files.assertUsable(documentIds, 'plots');
    const result = await this.sales.updateOne(
      { _id: id },
      { $addToSet: { documentIds: { $each: documentIds.map((fileId) => new Types.ObjectId(fileId)) } } },
    );
    if (!result.matchedCount) throw new NotFoundException('Sale not found');
  }

  private checkDates({ saleDate, firstMonth }: { saleDate: string; firstMonth: string }) {
    if (saleDate > today()) throw new BadRequestException('The sale date cannot be in the future');
    if (firstMonth < monthOf(saleDate)) throw new BadRequestException('The first installment month cannot be before the sale date');
  }

  private async customerFor(dto: CreateSaleDto, session: ClientSession): Promise<Types.ObjectId> {
    if (dto.customer) {
      const [customer] = await this.customers.create([dto.customer], { session });
      return customer._id;
    }
    const customer = await this.customers.findById(dto.customerId).session(session);
    if (!customer) throw new NotFoundException('Customer not found');
    return customer._id;
  }
}
