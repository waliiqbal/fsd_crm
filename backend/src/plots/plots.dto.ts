import { Type } from 'class-transformer';
import {
  ArrayMaxSize, ArrayMinSize, IsArray, IsDefined, IsIn, IsInt, IsMongoId, IsNotEmpty, IsOptional, IsString, Matches, Max, MaxLength, Min, ValidateNested,
} from 'class-validator';
import { DATE_RE, MONTH_RE } from '../common/dates.js';
import { normalizeCnic, normalizePhone, normalizePlotNo, normalizeTid } from '../common/normalize.js';
import { EmptyToUndefined, Normalize, Trim } from '../common/transforms.js';
import { PLOT_TYPES, type PaymentMethod, type PaymentStatus, type PlotType } from './plots.schemas.js';

const MAX_MONEY = 10_000_000_000;
// Starts with a digit, so a plot can never get the code of a shop (P2-S12).
const PLOT_NO_RE = /^\d{1,5}([-/]?[A-Z0-9]{1,4})?$/;
const PLOT_NO_MESSAGE = 'Plot number must start with a number, like 12 or 12-A';

export class CustomerDto {
  @Trim() @IsString() @IsNotEmpty({ message: 'Enter the customer name' }) @MaxLength(80) name: string;
  @EmptyToUndefined() @Trim() @IsOptional() @IsString() @MaxLength(80) fatherName?: string;
  @EmptyToUndefined() @Normalize(normalizeCnic) @IsOptional() @Matches(/^\d{13}$/, { message: 'CNIC must have 13 digits' }) cnic?: string;
  @Normalize(normalizePhone) @Matches(/^\d{7,15}$/, { message: 'Enter a valid customer phone number' }) phone: string;
  @EmptyToUndefined() @Trim() @IsOptional() @IsString() @MaxLength(200) address?: string;
}

class ExtraDto {
  @Trim() @IsString() @IsNotEmpty({ message: 'Enter what the extra charge is for' }) @MaxLength(60) label: string;
  @IsInt() @Min(1) @Max(MAX_MONEY) amount: number;
}

class PaymentDetailsDto {
  @IsIn(['tid', 'cash']) method: PaymentMethod;
  @EmptyToUndefined() @Normalize(normalizeTid) @IsOptional()
  @Matches(/^[A-Z0-9-]{4,40}$/, { message: 'Transaction ID can have only letters and numbers' }) tid?: string;
  @IsOptional() @IsMongoId() screenshotId?: string;
}

export class CreateSaleDto {
  @IsIn([1, 2], { message: 'Choose Phase 1 or Phase 2' }) phase: number;
  @IsIn(PLOT_TYPES) type: PlotType;
  @Normalize(normalizePlotNo) @Matches(PLOT_NO_RE, { message: PLOT_NO_MESSAGE }) plotNo: string;
  @Trim() @IsString() @MaxLength(40) area: string;

  @IsInt() @Min(1, { message: 'Enter the actual price' }) @Max(MAX_MONEY) actualPrice: number;
  @IsInt() @Min(0) @Max(MAX_MONEY) advance: number;
  @IsInt() @Min(1, { message: 'Enter the number of installments' }) @Max(360, { message: 'At most 360 installments' }) installmentCount: number;
  @IsInt() @Min(1, { message: 'Enter the monthly installment' }) @Max(MAX_MONEY) monthlyInstallment: number;
  @Matches(MONTH_RE, { message: 'Choose the first installment month' }) firstMonth: string;
  @Matches(DATE_RE, { message: 'Choose the sale date' }) saleDate: string;

  @EmptyToUndefined() @Trim() @IsOptional() @IsString() @MaxLength(20) ledgerPage?: string;
  @EmptyToUndefined() @Trim() @IsOptional() @IsString() @MaxLength(80) reference?: string;
  @IsOptional() @IsInt() @Min(1) @Max(MAX_MONEY) rate?: number;
  @IsArray() @ArrayMaxSize(20) @ValidateNested({ each: true }) @Type(() => ExtraDto) extras: ExtraDto[];
  @IsArray() @ArrayMaxSize(30) @IsMongoId({ each: true }) documentIds: string[];

  /** Either an existing customer, or the details of a new one. */
  @IsOptional() @IsMongoId() customerId?: string;
  @IsOptional() @ValidateNested() @Type(() => CustomerDto) customer?: CustomerDto;

  /** How the advance was paid. */
  @IsDefined() @ValidateNested() @Type(() => PaymentDetailsDto) advancePayment: PaymentDetailsDto;
}

/** The whole set of editable fields; the form always sends all of them. */
export class UpdateSaleDto {
  @IsIn([1, 2]) phase: number;
  @IsIn(PLOT_TYPES) type: PlotType;
  @Normalize(normalizePlotNo) @Matches(PLOT_NO_RE, { message: PLOT_NO_MESSAGE }) plotNo: string;
  @Trim() @IsString() @MaxLength(40) area: string;
  @IsInt() @Min(1) @Max(MAX_MONEY) actualPrice: number;
  @IsInt() @Min(0) @Max(MAX_MONEY) advance: number;
  @IsInt() @Min(1) @Max(360) installmentCount: number;
  @IsInt() @Min(1) @Max(MAX_MONEY) monthlyInstallment: number;
  @Matches(MONTH_RE) firstMonth: string;
  @Matches(DATE_RE) saleDate: string;
  @Trim() @IsString() @MaxLength(20) ledgerPage: string;
  @Trim() @IsString() @MaxLength(80) reference: string;
  @IsOptional() @IsInt() @Min(1) @Max(MAX_MONEY) rate?: number;
  @IsArray() @ArrayMaxSize(20) @ValidateNested({ each: true }) @Type(() => ExtraDto) extras: ExtraDto[];
}

export class AddDocumentsDto {
  @IsArray() @ArrayMaxSize(30) @IsMongoId({ each: true }) documentIds: string[];
}

export class CollectAdvanceDto extends PaymentDetailsDto {
  @Matches(DATE_RE, { message: 'Choose the payment date' }) paidOn: string;
}

export class CollectInstallmentsDto extends CollectAdvanceDto {
  /** The months shown to the staff member. They must be the oldest unpaid ones when the server saves. */
  @IsArray() @ArrayMinSize(1, { message: 'Choose at least one installment' }) @ArrayMaxSize(360) @Matches(MONTH_RE, { each: true }) months: string[];
}

export class UpdatePaymentDto {
  @EmptyToUndefined() @Normalize(normalizeTid) @IsOptional()
  @Matches(/^[A-Z0-9-]{4,40}$/, { message: 'Transaction ID can have only letters and numbers' }) tid?: string;
  @IsOptional() @IsMongoId() screenshotId?: string;
}

export class RejectPaymentDto {
  @Trim() @IsString() @IsNotEmpty({ message: 'Write the reason, so staff know what to fix' }) @MaxLength(200) reason: string;
}

export class AddPlotsDto {
  @IsIn([1, 2]) phase: number;
  @IsIn(PLOT_TYPES) type: PlotType;
  @Normalize(normalizePlotNo) @Matches(PLOT_NO_RE, { message: PLOT_NO_MESSAGE }) from: string;
  /** Given only for a range, such as 1 to 50. */
  @EmptyToUndefined() @Normalize(normalizePlotNo) @IsOptional() @Matches(/^\d{1,5}$/, { message: 'The last number must be a plain number' }) to?: string;
  @EmptyToUndefined() @Trim() @IsOptional() @IsString() @MaxLength(40) area?: string;
  @IsOptional() @IsInt() @Min(1) @Max(MAX_MONEY) price?: number;
}

class PageQuery {
  @IsOptional() @IsString() @MaxLength(80) q?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page?: number;
}

export class PlotListQuery extends PageQuery {
  @IsOptional() @IsIn(['1', '2']) phase?: string;
  @IsOptional() @IsIn(['sold', 'available', 'late']) show?: 'sold' | 'available' | 'late';
}

export class CustomerListQuery extends PageQuery {}

export class SlipListQuery extends PageQuery {
  @IsOptional() @Matches(MONTH_RE) month?: string;
  @IsOptional() @IsIn(['pending', 'approved', 'rejected']) status?: PaymentStatus;
}

export class DashboardQuery {
  @IsOptional() @Matches(MONTH_RE) month?: string;
}
