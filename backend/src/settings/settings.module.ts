import { Body, Controller, Get, Injectable, Module, OnApplicationBootstrap, Put } from '@nestjs/common';
import { InjectModel, MongooseModule } from '@nestjs/mongoose';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { Model } from 'mongoose';
import { OwnerOnly } from '../auth/access.decorators.js';
import { Trim } from '../common/transforms.js';
import { DEFAULT_TERMS, OLD_DEFAULT_TERMS, Settings, SettingsSchema } from './settings.schema.js';

class UpdateSettingsDto {
  @Trim() @IsString() @IsNotEmpty({ message: 'Enter the business name' }) @MaxLength(100) businessName: string;
  @Trim() @IsString() @MaxLength(100) businessNameUrdu: string;
  @Trim() @IsString() @MaxLength(60) receiptTitle: string;
  @Trim() @IsString() @MaxLength(40) receiptTitleEnd: string;
  @Trim() @IsString() @MaxLength(60) companyName: string;
  @Trim() @IsString() @MaxLength(60) companyTagline: string;
  @Trim() @IsString() @MaxLength(200) address: string;
  @Trim() @IsString() @MaxLength(60) phone: string;
  @Trim() @IsString() @MaxLength(3000) receiptTerms: string;
}

const ID = 'main';
const FIELDS = '-_id businessName businessNameUrdu receiptTitle receiptTitleEnd companyName companyTagline address phone receiptTerms';

@Injectable()
class SettingsService implements OnApplicationBootstrap {
  constructor(@InjectModel(Settings.name) private readonly settings: Model<Settings>) {}

  /** Terms the owner never edited follow the paper receipt; edited ones stay. */
  async onApplicationBootstrap() {
    await this.settings.updateOne({ _id: ID, receiptTerms: OLD_DEFAULT_TERMS }, { $set: { receiptTerms: DEFAULT_TERMS } });
  }

  async get() {
    return (await this.settings.findById(ID).select(FIELDS)) ?? this.save({});
  }

  save(values: Partial<UpdateSettingsDto>) {
    return this.settings
      .findByIdAndUpdate(ID, { $set: values }, { upsert: true, setDefaultsOnInsert: true, returnDocument: 'after' })
      .select(FIELDS);
  }
}

@Controller('settings')
class SettingsController {
  constructor(private readonly settings: SettingsService) {}

  /** Everyone reads these: they are printed on every slip. */
  @Get() get() {
    return this.settings.get();
  }

  @OwnerOnly() @Put() update(@Body() dto: UpdateSettingsDto) {
    return this.settings.save(dto);
  }
}

@Module({
  imports: [MongooseModule.forFeature([{ name: Settings.name, schema: SettingsSchema }])],
  controllers: [SettingsController],
  providers: [SettingsService],
})
export class SettingsModule {}
