import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

/** The terms of the office's paper receipt. The part from "نوٹ" on is printed as the note. */
export const DEFAULT_TERMS = `زمین قیمت / رجسٹری خرچہ / انتقال فیس / نشاندہی / بقایاجات / فرد وغیرہ مندرجہ بالا اندراجات میرے علم کے مطابق درست ہیں۔
پڑھ کر / سن کر دستخط کر دیے ہیں لہٰذا کسی قسم کی غلطی کی صورت میں خود ذمہ دار ہوں گا / ہوں گی۔
نوٹ: اگر کوئی خریدار پلاٹ کا قبضہ لے کر مکان تعمیر کر کے ڈیفالٹر ہو گا تو اس کی ادا شدہ رقم کرایہ تصور کی جائے گی۔
تمام معاملات اصل رسید پر طے کیے جائیں گے۔ اور رقم کلیئر ہونے کی تاریخ سے لے کر 3 ماہ کے اندر رجسٹری کروانے کے پابند ہوں گے۔ لیٹ کرنے کی صورت میں ہر ماہ کے حساب سے 10000/- روپے جرمانہ ادا کرنا ہوگا۔`;

/** The default before the paper receipt was copied in full; it ended after the first sentence of the last line. */
export const OLD_DEFAULT_TERMS = DEFAULT_TERMS.slice(0, DEFAULT_TERMS.indexOf(' اور رقم کلیئر'));

/** One document holds the settings of the whole CRM. */
@Schema({ timestamps: true, versionKey: false, collection: 'settings' })
export class Settings {
  @Prop({ type: String }) _id: string;
  @Prop({ default: 'Yasir Town' }) businessName: string;
  @Prop({ default: 'یاسر ٹاؤن' }) businessNameUrdu: string;
  /** The header of the paper receipt. */
  @Prop({ default: 'المدینہ ٹاؤن ڈویلپرز' }) receiptTitle: string;
  @Prop({ default: 'ہاؤسنگ سکیم' }) receiptTitleEnd: string;
  @Prop({ default: 'المدینہ انٹرپرائزز' }) companyName: string;
  @Prop({ default: 'ڈویلپر اینڈ ٹاؤن پلانرز' }) companyTagline: string;
  @Prop({ default: '' }) address: string;
  @Prop({ default: '' }) phone: string;
  @Prop({ default: DEFAULT_TERMS }) receiptTerms: string;
  /** Used from the rent phase onwards. */
  @Prop({ default: 10 }) rentIncreasePercent: number;
}
export const SettingsSchema = SchemaFactory.createForClass(Settings);
