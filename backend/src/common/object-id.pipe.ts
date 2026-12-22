import { Injectable, NotFoundException, PipeTransform } from '@nestjs/common';
import { Types } from 'mongoose';

@Injectable()
export class ObjectIdPipe implements PipeTransform<string, Types.ObjectId> {
  transform(value: string): Types.ObjectId {
    if (!/^[a-f\d]{24}$/i.test(value)) throw new NotFoundException('Record not found');
    return new Types.ObjectId(value);
  }
}
