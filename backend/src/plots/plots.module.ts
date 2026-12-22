import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { StoredFile, StoredFileSchema } from '../files/file.schema.js';
import { FilesModule } from '../files/files.module.js';
import { CustomersService } from './customers.service.js';
import { DashboardService } from './dashboard.service.js';
import { PaymentsService } from './payments.service.js';
import { PlotsController } from './plots.controller.js';
import {
  Customer, CustomerSchema, Plot, PlotPayment, PlotPaymentSchema, PlotSale, PlotSaleSchema, PlotSchema, PlotSlip, PlotSlipSchema,
} from './plots.schemas.js';
import { PlotsService } from './plots.service.js';
import { SalesService } from './sales.service.js';
import { SlipsService } from './slips.service.js';

@Module({
  imports: [
    FilesModule,
    MongooseModule.forFeature([
      { name: Plot.name, schema: PlotSchema },
      { name: Customer.name, schema: CustomerSchema },
      { name: PlotSale.name, schema: PlotSaleSchema },
      { name: PlotPayment.name, schema: PlotPaymentSchema },
      { name: PlotSlip.name, schema: PlotSlipSchema },
      { name: StoredFile.name, schema: StoredFileSchema },
    ]),
  ],
  controllers: [PlotsController],
  providers: [PlotsService, SalesService, CustomersService, PaymentsService, SlipsService, DashboardService],
})
export class PlotsModule {}
