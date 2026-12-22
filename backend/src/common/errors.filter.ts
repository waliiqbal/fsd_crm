import { ArgumentsHost, Catch, ConflictException, HttpServer, NotFoundException } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import mongoose from 'mongoose';

const DUPLICATE_MESSAGES: Record<string, string> = {
  username: 'This username is already taken',
  phone: 'This phone number already belongs to a staff member',
  email: 'This email already belongs to a staff member',
  cnic: 'A customer with this CNIC already exists',
  code: 'This plot is already in the CRM',
  plotId: 'This plot is already sold',
  tid: 'This transaction ID has already been used',
  month: 'This installment was just collected by someone else. Refresh the page',
};

export const isDuplicateKey = (error: unknown): error is { code: 11000; keyPattern?: Record<string, number> } =>
  typeof error === 'object' && error !== null && (error as { code?: number }).code === 11000;

/** Turns database errors the person can act on into clear messages. */
@Catch()
export class ErrorsFilter extends BaseExceptionFilter {
  constructor(server: HttpServer) {
    super(server);
  }

  override catch(error: unknown, host: ArgumentsHost) {
    if (isDuplicateKey(error)) {
      const field = Object.keys(error.keyPattern ?? {}).find((key) => DUPLICATE_MESSAGES[key]);
      return super.catch(new ConflictException(field ? DUPLICATE_MESSAGES[field] : 'This record already exists'), host);
    }
    if (error instanceof mongoose.Error.CastError) {
      return super.catch(new NotFoundException('Record not found'), host);
    }
    return super.catch(error, host);
  }
}
