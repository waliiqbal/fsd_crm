import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

@Schema({ versionKey: false })
export class Counter {
  @Prop({ type: String }) _id: string;
  @Prop({ required: true }) value: number;
}
export const CounterSchema = SchemaFactory.createForClass(Counter);
