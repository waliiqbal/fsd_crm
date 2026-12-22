import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

export const DEFAULT_TERMS = `زمین قیمت / رجسٹری خرچہ / انتقال فیس / نشاندہی / بقایاجات / فرد وغیرہ مندرجہ بالا اندراجات میرے علم کے مطابق درست ہیں۔
پڑھ کر / سن کر دستخط کر دیے ہیں لہٰذا کسی قسم کی غلطی کی صورت میں خود ذمہ دار ہوں گا / ہوں گی۔
نوٹ: اگر کوئی خریدار پلاٹ کا قبضہ لے کر مکان تعمیر کر کے ڈیفالٹر ہو گا تو اس کی ادا شدہ رقم کرایہ تصور کی جائے گی۔
تمام معاملات اصل رسید پر طے کیے جائیں گے۔`;

/** One document holds the settings of the whole CRM. */
@Schema({ timestamps: true, versionKey: false, collection: 'settings' })
export class Settings {
  @Prop({ type: String }) _id: string;
  @Prop({ default: 'Yasir Town' }) businessName: string;
  @Prop({ default: 'یاسر ٹاؤن' }) businessNameUrdu: string;
  @Prop({ default: '' }) address: string;
  @Prop({ default: '' }) phone: string;
  @Prop({ default: DEFAULT_TERMS }) receiptTerms: string;
  /** Used from the rent phase onwards. */
  @Prop({ default: 10 }) rentIncreasePercent: number;
}
export const SettingsSchema = SchemaFactory.createForClass(Settings);
