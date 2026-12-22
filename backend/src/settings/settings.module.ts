import { Body, Controller, Get, Injectable, Module, Put } from '@nestjs/common';
import { InjectModel, MongooseModule } from '@nestjs/mongoose';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { Model } from 'mongoose';
import { OwnerOnly } from '../auth/access.decorators.js';
import { Trim } from '../common/transforms.js';
import { Settings, SettingsSchema } from './settings.schema.js';

class UpdateSettingsDto {
  @Trim() @IsString() @IsNotEmpty({ message: 'Enter the business name' }) @MaxLength(100) businessName: string;
  @Trim() @IsString() @MaxLength(100) businessNameUrdu: string;
  @Trim() @IsString() @MaxLength(200) address: string;
  @Trim() @IsString() @MaxLength(60) phone: string;
  @Trim() @IsString() @MaxLength(3000) receiptTerms: string;
}

const ID = 'main';
const FIELDS = '-_id businessName businessNameUrdu address phone receiptTerms';

@Injectable()
class SettingsService {
  constructor(@InjectModel(Settings.name) private readonly settings: Model<Settings>) {}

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
