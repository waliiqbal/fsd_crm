import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Put, Query } from '@nestjs/common';
import { Types } from 'mongoose';
import { CurrentUser, ForBusiness, OwnerOnly } from '../auth/access.decorators.js';
import { ObjectIdPipe } from '../common/object-id.pipe.js';
import type { UserDocument } from '../users/user.schema.js';
import { CustomersService } from './customers.service.js';
import { DashboardService } from './dashboard.service.js';
import { PaymentsService } from './payments.service.js';
import {
  AddDocumentsDto, AddPlotsDto, CollectAdvanceDto, CollectInstallmentsDto, CreateSaleDto, CustomerDto, CustomerListQuery, DashboardQuery,
  PlotListQuery, RejectPaymentDto, SlipListQuery, UpdatePaymentDto, UpdateSaleDto,
} from './plots.dto.js';
import { PlotsService } from './plots.service.js';
import { SalesService } from './sales.service.js';
import { SlipsService } from './slips.service.js';

const Id = () => Param('id', ObjectIdPipe);

@ForBusiness('plots')
@Controller('plots')
export class PlotsController {
  constructor(
    private readonly plots: PlotsService,
    private readonly sales: SalesService,
    private readonly customers: CustomersService,
    private readonly payments: PaymentsService,
    private readonly slips: SlipsService,
    private readonly dashboard: DashboardService,
  ) {}

  @Get('dashboard') getDashboard(@Query() query: DashboardQuery) {
    return this.dashboard.month(query.month);
  }

  @Get('list') listPlots(@Query() query: PlotListQuery) {
    return this.plots.list(query);
  }

  @Post('list') addPlots(@Body() dto: AddPlotsDto) {
    return this.plots.add(dto);
  }

  @OwnerOnly() @HttpCode(204) @Delete('list/:id') removePlot(@Id() id: Types.ObjectId) {
    return this.plots.remove(id);
  }

  @Post('sales') createSale(@Body() dto: CreateSaleDto, @CurrentUser() user: UserDocument) {
    return this.sales.create(dto, user);
  }

  @Get('sales/:id') getSale(@Id() id: Types.ObjectId) {
    return this.sales.get(id);
  }

  @OwnerOnly() @HttpCode(204) @Put('sales/:id') updateSale(@Id() id: Types.ObjectId, @Body() dto: UpdateSaleDto) {
    return this.sales.update(id, dto);
  }

  @HttpCode(204) @Post('sales/:id/documents') addDocuments(@Id() id: Types.ObjectId, @Body() dto: AddDocumentsDto) {
    return this.sales.addDocuments(id, dto.documentIds);
  }

  @Post('sales/:id/installments') collectInstallments(
    @Id() id: Types.ObjectId, @Body() dto: CollectInstallmentsDto, @CurrentUser() user: UserDocument,
  ) {
    return this.payments.collectInstallments(id, dto, user);
  }

  @Post('sales/:id/advance') collectAdvance(@Id() id: Types.ObjectId, @Body() dto: CollectAdvanceDto, @CurrentUser() user: UserDocument) {
    return this.payments.collectAdvance(id, dto, user);
  }

  @Get('customers') listCustomers(@Query() query: CustomerListQuery) {
    return this.customers.list(query);
  }

  @Get('customers/:id') getCustomer(@Id() id: Types.ObjectId) {
    return this.customers.get(id);
  }

  @HttpCode(204) @Put('customers/:id') updateCustomer(@Id() id: Types.ObjectId, @Body() dto: CustomerDto) {
    return this.customers.update(id, dto);
  }

  @Get('payments/pending') pendingPayments() {
    return this.slips.pendingPayments();
  }

  @Get('payments/sent-back') rejectedPayments(@CurrentUser() user: UserDocument) {
    return this.slips.rejectedPayments(user._id);
  }

  @HttpCode(204) @Patch('payments/:id') updatePayment(@Id() id: Types.ObjectId, @Body() dto: UpdatePaymentDto) {
    return this.payments.update(id, dto);
  }

  @OwnerOnly() @HttpCode(204) @Post('payments/:id/approve') approve(@Id() id: Types.ObjectId, @CurrentUser() user: UserDocument) {
    return this.payments.approve(id, user);
  }

  @OwnerOnly() @HttpCode(204) @Post('payments/:id/reject') reject(
    @Id() id: Types.ObjectId, @Body() dto: RejectPaymentDto, @CurrentUser() user: UserDocument,
  ) {
    return this.payments.reject(id, dto.reason, user);
  }

  @Get('payments/:id/print') printPayment(@Id() id: Types.ObjectId) {
    return this.slips.printByPayment(id);
  }

  @Get('slips') listSlips(@Query() query: SlipListQuery) {
    return this.slips.list(query);
  }

  @Get('slips/:id/print') printSlip(@Id() id: Types.ObjectId) {
    return this.slips.printBySlip(id);
  }
}
