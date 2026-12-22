import { Global, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Counter, CounterSchema } from './counter.schema.js';
import { DatabaseService } from './database.service.js';
import { LATER_PHASE_MODELS } from './later-phases.schemas.js';

@Global()
@Module({
  imports: [MongooseModule.forFeature([{ name: Counter.name, schema: CounterSchema }, ...LATER_PHASE_MODELS])],
  providers: [DatabaseService],
  exports: [DatabaseService],
})
export class DatabaseModule {}
