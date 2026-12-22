import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import { BUSINESSES, ROLES, type Business, type Role } from '../common/constants.js';

@Schema({ timestamps: true, collection: 'users' })
export class User {
  @Prop({ required: true }) name: string;
  @Prop({ required: true, unique: true }) username: string;
  @Prop({ index: { unique: true, sparse: true } }) phone?: string;
  @Prop({ index: { unique: true, sparse: true } }) email?: string;
  @Prop({ required: true, select: false }) passwordHash: string;
  @Prop({ type: String, enum: ROLES, required: true }) role: Role;
  @Prop({ type: [String], enum: BUSINESSES, default: [] }) businesses: Business[];
  @Prop({ type: { canRenew: Boolean }, _id: false, default: () => ({ canRenew: false }) })
  permissions: { canRenew: boolean };
  @Prop({ default: 0 }) salary: number;
  @Prop({ default: true }) active: boolean;
  /** Raised when the password changes or the person is switched off; older logins stop working. */
  @Prop({ default: 0 }) sessionVersion: number;
}

export type UserDocument = HydratedDocument<User>;
export const UserSchema = SchemaFactory.createForClass(User);
