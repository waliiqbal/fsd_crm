import { Injectable, OnApplicationBootstrap } from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { Model, type ClientSession, type Connection } from 'mongoose';
import { Counter } from './counter.schema.js';

@Injectable()
export class DatabaseService implements OnApplicationBootstrap {
  constructor(
    @InjectConnection() private readonly connection: Connection,
    @InjectModel(Counter.name) private readonly counters: Model<Counter>,
  ) {}

  async onApplicationBootstrap() {
    const hello = await this.connection.db!.admin().command({ hello: 1 });
    if (!hello.setName && hello.msg !== 'isdbgrid') {
      throw new Error(
        'MongoDB must run as a replica set, because sales and payments are saved in transactions. ' +
          'MongoDB Atlas already is one; for a local database use "docker compose up -d" (see README).',
      );
    }
    // The unique indexes are what stop double sales and double payments, so the
    // server must not accept requests before every one of them exists.
    await Promise.all(Object.values(this.connection.models).map((model) => model.init()));
  }

  /** Runs all writes in `work` together: either every one is saved, or none is. */
  transaction<T>(work: (session: ClientSession) => Promise<T>): Promise<T> {
    return this.connection.withSession((session) => session.withTransaction(() => work(session)));
  }

  /** Reserves `count` numbers in a series and returns the first. */
  async nextNumbers(series: string, count: number, session: ClientSession): Promise<number> {
    const start = 1001;
    const counter = await this.counters.findOneAndUpdate(
      { _id: series },
      [{ $set: { value: { $add: [{ $ifNull: ['$value', start - 1] }, count] } } }],
      { upsert: true, returnDocument: 'after', session, updatePipeline: true },
    );
    return counter!.value - count + 1;
  }
}
