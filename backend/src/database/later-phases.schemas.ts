import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { SchemaTypes, Types } from 'mongoose';

// Rent, Farm House and expenses are built in later phases. Their collections
// exist from the start so that those phases only add screens and rules.

const PAYMENT_STATUS = ['pending', 'approved', 'rejected'];
const ref = (model: string) => ({ type: SchemaTypes.ObjectId, ref: model });

@Schema({ timestamps: true, collection: 'properties' })
export class Property {
  @Prop({ required: true }) name: string;
  @Prop({ enum: ['shop', 'house', 'portion', 'flat'], required: true }) type: string;
  @Prop() address?: string;
  @Prop() notes?: string;
}

@Schema({ timestamps: true, collection: 'agreements' })
export class Agreement {
  @Prop({ ...ref('Property'), required: true, index: true }) propertyId: Types.ObjectId;
  @Prop({ type: { name: String, fatherName: String, cnic: String, phone: String }, _id: false })
  tenant: { name: string; fatherName?: string; cnic?: string; phone?: string };
  @Prop({ required: true }) start: string;
  @Prop({ required: true }) end: string;
  @Prop({ required: true }) rent: number;
  @Prop(ref('StoredFile')) agreementFileId?: Types.ObjectId;
  @Prop(ref('StoredFile')) policeFileId?: Types.ObjectId;
  @Prop(ref('Agreement')) renewedFrom?: Types.ObjectId;
  @Prop(ref('User')) renewedBy?: Types.ObjectId;
}

@Schema({ timestamps: true, collection: 'rentPayments' })
export class RentPayment {
  @Prop({ ...ref('Property'), required: true, index: true }) propertyId: Types.ObjectId;
  @Prop({ ...ref('Agreement'), required: true }) agreementId: Types.ObjectId;
  @Prop({ required: true }) month: string;
  @Prop() billNo?: string;
  @Prop() receiptNo?: number;
  @Prop({ required: true }) amount: number;
  @Prop({ enum: ['tid', 'cash'] }) method: string;
  @Prop() tid?: string;
  @Prop(ref('StoredFile')) screenshotId?: Types.ObjectId;
  @Prop({ enum: PAYMENT_STATUS, default: 'pending' }) status: string;
}

@Schema({ timestamps: true, collection: 'farmEntries' })
export class FarmEntry {
  @Prop({ required: true, index: true }) date: string;
  @Prop({ enum: ['pool', 'cricket', 'badminton'], required: true }) activity: string;
  @Prop() customer?: string;
  @Prop({ required: true }) amount: number;
  @Prop() note?: string;
  @Prop({ enum: ['tid', 'cash'] }) method: string;
  @Prop() tid?: string;
  @Prop({ enum: PAYMENT_STATUS, default: 'pending' }) status: string;
}

@Schema({ timestamps: true, collection: 'expenses' })
export class Expense {
  @Prop({ required: true, index: true }) date: string;
  @Prop({ required: true }) category: string;
  @Prop({ enum: ['plot', 'property', 'farm', 'office'], required: true }) where: string;
  @Prop({ required: true }) amount: number;
  @Prop() voucherNo?: number;
  @Prop(ref('User')) paidBy?: Types.ObjectId;
}

export const LATER_PHASE_MODELS = [
  { name: Property.name, schema: SchemaFactory.createForClass(Property) },
  { name: Agreement.name, schema: SchemaFactory.createForClass(Agreement) },
  { name: RentPayment.name, schema: SchemaFactory.createForClass(RentPayment) },
  { name: FarmEntry.name, schema: SchemaFactory.createForClass(FarmEntry) },
  { name: Expense.name, schema: SchemaFactory.createForClass(Expense) },
];
