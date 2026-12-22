import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';
import { BUSINESSES, type Business } from '../common/constants.js';

@Schema({ timestamps: true, collection: 'files' })
export class StoredFile {
  @Prop({ required: true }) name: string;
  @Prop({ required: true }) mimeType: string;
  @Prop({ required: true }) bytes: number;
  @Prop({ type: String, enum: BUSINESSES, required: true }) business: Business;
  @Prop({ required: true }) publicId: string;
  @Prop({ required: true }) resourceType: string;
  @Prop({ required: true }) format: string;
  @Prop({ type: SchemaTypes.ObjectId, ref: 'User', required: true }) uploadedBy: Types.ObjectId;
}
export type StoredFileDocument = HydratedDocument<StoredFile>;
export const StoredFileSchema = SchemaFactory.createForClass(StoredFile);
