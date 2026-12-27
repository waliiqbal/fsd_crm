import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';

export const PLOT_TYPES = ['plot', 'shop'] as const;
export type PlotType = (typeof PLOT_TYPES)[number];
export type PaymentKind = 'advance' | 'installment';
/** tid: transferred to the owner's account. cash: handed to the owner in person. */
export type PaymentMethod = 'tid' | 'cash';
export type PaymentStatus = 'pending' | 'approved' | 'rejected';

const ref = (model: string) => ({ type: SchemaTypes.ObjectId, ref: model });

@Schema({ timestamps: true, collection: 'plots' })
export class Plot {
  /** P1-12, P2-12, or P2-S12 for a shop. */
  @Prop({ required: true, unique: true }) code: string;
  /** Yasir Town Phase 1 or Phase 2. */
  @Prop({ required: true, enum: [1, 2] }) phase: number;
  @Prop({ type: String, required: true, enum: PLOT_TYPES }) type: PlotType;
  @Prop({ required: true }) plotNo: string;
  @Prop() area?: string;
  @Prop() price?: number;
  @Prop({ type: String, enum: ['available', 'sold'], default: 'available' }) status: 'available' | 'sold';
}
export type PlotDocument = HydratedDocument<Plot>;
export const PlotSchema = SchemaFactory.createForClass(Plot);

@Schema({ timestamps: true, collection: 'customers' })
export class Customer {
  @Prop({ required: true }) name: string;
  @Prop() fatherName?: string;
  @Prop() cnic?: string;
  @Prop({ required: true, index: true }) phone: string;
  @Prop() address?: string;
}
export type CustomerDocument = HydratedDocument<Customer>;
export const CustomerSchema = SchemaFactory.createForClass(Customer);
CustomerSchema.index({ cnic: 1 }, { unique: true, partialFilterExpression: { cnic: { $exists: true } } });

@Schema({ timestamps: true, collection: 'plotSales' })
export class PlotSale {
  @Prop({ ...ref('Customer'), required: true, index: true }) customerId: Types.ObjectId;
  @Prop({ ...ref('Plot'), required: true }) plotId: Types.ObjectId;
  @Prop({ required: true }) saleDate: string;
  @Prop({ required: true }) actualPrice: number;
  @Prop({ required: true }) advance: number;
  @Prop({ required: true }) installmentCount: number;
  @Prop({ required: true }) monthlyInstallment: number;
  /** advance + installmentCount x monthlyInstallment. */
  @Prop({ required: true }) installmentTotal: number;
  @Prop({ required: true }) firstMonth: string;
  @Prop() ledgerPage?: string;
  @Prop() reference?: string;
  /** Price per marla, as written in the khata. */
  @Prop() rate?: number;
  @Prop({ type: [{ label: String, amount: Number }], _id: false, default: [] })
  extras: { label: string; amount: number }[];
  @Prop({ type: [ref('StoredFile')], default: [] }) documentIds: Types.ObjectId[];
  @Prop({ type: String, enum: ['active', 'completed'], default: 'active' }) status: 'active' | 'completed';
  /** True while this sale owns the plot, which the unique index below allows only once per plot. */
  @Prop({ default: true }) holdsPlot: boolean;
  /** Raised by every change that depends on the sale's terms, so that two of them cannot overlap. */
  @Prop({ default: 0 }) revision: number;
  @Prop({ ...ref('User'), required: true }) createdBy: Types.ObjectId;
}
export type PlotSaleDocument = HydratedDocument<PlotSale>;
export const PlotSaleSchema = SchemaFactory.createForClass(PlotSale);
PlotSaleSchema.index({ plotId: 1 }, { unique: true, partialFilterExpression: { holdsPlot: true } });

/** One handover of money. It covers one or more installments and is approved or rejected as a whole. */
@Schema({ timestamps: true, collection: 'plotPayments' })
export class PlotPayment {
  @Prop({ ...ref('PlotSale'), required: true, index: true }) saleId: Types.ObjectId;
  @Prop({ ...ref('Customer'), required: true }) customerId: Types.ObjectId;
  @Prop({ type: String, enum: ['advance', 'installment'], required: true }) kind: PaymentKind;
  @Prop({ type: [String], default: [] }) months: string[];
  @Prop({ required: true }) amount: number;
  @Prop({ required: true }) paidOn: string;
  @Prop({ type: String, enum: ['tid', 'cash'], required: true }) method: PaymentMethod;
  @Prop() tid?: string;
  @Prop(ref('StoredFile')) screenshotId?: Types.ObjectId;
  @Prop({ type: String, enum: ['pending', 'approved', 'rejected'], required: true }) status: PaymentStatus;
  /** False once rejected. */
  @Prop({ default: true }) live: boolean;
  @Prop({ ...ref('User'), required: true }) takenBy: Types.ObjectId;
  @Prop(ref('User')) decidedBy?: Types.ObjectId;
  @Prop() decidedAt?: Date;
  @Prop() rejectReason?: string;
}
export type PlotPaymentDocument = HydratedDocument<PlotPayment>;
export const PlotPaymentSchema = SchemaFactory.createForClass(PlotPayment);
PlotPaymentSchema.index({ status: 1, createdAt: -1 });
PlotPaymentSchema.index({ tid: 1 }, { unique: true, partialFilterExpression: { live: true, tid: { $exists: true } } });

/** The paper the customer takes home: one per installment. */
@Schema({ timestamps: true, collection: 'plotSlips' })
export class PlotSlip {
  @Prop({ ...ref('PlotPayment'), required: true, index: true }) paymentId: Types.ObjectId;
  @Prop({ ...ref('PlotSale'), required: true }) saleId: Types.ObjectId;
  @Prop({ ...ref('Customer'), required: true, index: true }) customerId: Types.ObjectId;
  @Prop({ required: true, unique: true }) slipNo: number;
  @Prop({ type: String, enum: ['advance', 'installment'], required: true }) kind: PaymentKind;
  /** The installment's month. Empty on the advance slip. */
  @Prop({ type: String, default: null, index: true }) month: string | null;
  @Prop({ required: true }) amount: number;
  @Prop({ required: true, index: true }) paidOn: string;
  @Prop({ type: String, enum: ['pending', 'approved', 'rejected'], required: true }) status: PaymentStatus;
  @Prop({ default: true }) live: boolean;
  @Prop({ ...ref('User'), required: true }) takenBy: Types.ObjectId;
  @Prop(ref('User')) decidedBy?: Types.ObjectId;
  @Prop() decidedAt?: Date;
  @Prop() rejectReason?: string;
}
export type PlotSlipDocument = HydratedDocument<PlotSlip>;
export const PlotSlipSchema = SchemaFactory.createForClass(PlotSlip);
// The same installment (or advance) can never be collected twice. A rejected slip frees it again.
PlotSlipSchema.index({ saleId: 1, kind: 1, month: 1 }, { unique: true, partialFilterExpression: { live: true } });
