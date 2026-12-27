export type Business = 'plots' | 'rent' | 'farm';
export type PlotType = 'plot' | 'shop';
export type PaymentStatus = 'pending' | 'approved' | 'rejected';
export type PaymentKind = 'advance' | 'installment';
export type PaymentMethod = 'tid' | 'cash';

export interface User {
  id: string;
  name: string;
  username: string;
  phone?: string;
  email?: string;
  role: 'admin' | 'manager' | 'staff';
  businesses: Business[];
  salary: number;
  active: boolean;
}

export interface StaffLogin {
  user: User;
  password: string;
  email: { sent: true } | { sent: false; reason: 'not_configured' | 'no_address' | 'failed' };
}

export interface Settings {
  businessName: string;
  businessNameUrdu: string;
  receiptTitle: string;
  receiptTitleEnd: string;
  companyName: string;
  companyTagline: string;
  address: string;
  phone: string;
  receiptTerms: string;
}

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pages: number;
}

export interface PlotInfo {
  code: string;
  phase: number;
  type: PlotType;
  plotNo: string;
  area?: string;
}

export interface Progress {
  installmentCount: number;
  paidCount: number;
  pendingCount: number;
  total: number;
  paidAmount: number;
  pendingAmount: number;
  remainingAmount: number;
  overdueCount: number;
}

export interface CustomerRef {
  id: string;
  name: string;
  phone: string;
}

export interface PlotRow extends PlotInfo {
  id: string;
  price?: number;
  status: 'available' | 'sold';
  sale: { id: string; customer: CustomerRef; progress: Progress } | null;
}

export interface PlotPage extends Page<PlotRow> {
  counts: { all: number; sold: number; available: number; late: number };
}

export interface CustomerRow extends CustomerRef {
  fatherName?: string;
  cnic?: string;
  plots: string[];
  remainingAmount: number;
}

export interface CustomerDetails extends CustomerRef {
  fatherName?: string;
  cnic?: string;
  address?: string;
}

export interface CustomerPage extends CustomerDetails {
  totals: { total: number; paid: number; pending: number; remaining: number };
  sales: { id: string; saleDate: string; monthlyInstallment: number; plot: PlotInfo; progress: Progress }[];
  slips: Slip[];
}

export interface Slip {
  id: string;
  paymentId: string;
  saleId: string;
  slipNo: number;
  kind: PaymentKind;
  month: string | null;
  amount: number;
  paidOn: string;
  status: PaymentStatus;
  rejectReason?: string;
  plot: PlotInfo;
  customer: CustomerRef;
  takenBy: string;
  decidedBy?: string;
}

export interface Payment {
  id: string;
  saleId: string;
  kind: PaymentKind;
  months: string[];
  amount: number;
  paidOn: string;
  method: PaymentMethod;
  tid?: string;
  screenshot: FileRef | null;
  status: PaymentStatus;
  rejectReason?: string;
  plot: PlotInfo;
  customer: CustomerRef;
  takenBy: string;
}

export interface PrintedSlip {
  id: string;
  slipNo: number;
  kind: PaymentKind;
  month: string | null;
  amount: number;
  paidOn: string;
  plot: PlotInfo;
  customer: { name: string; fatherName?: string; address?: string };
  takenBy: string;
}

export interface FileRef {
  id: string;
  name: string;
}

export interface Extra {
  label: string;
  amount: number;
}

export interface Sale {
  id: string;
  plot: PlotInfo;
  customer: CustomerDetails;
  saleDate: string;
  actualPrice: number;
  advance: number;
  installmentCount: number;
  monthlyInstallment: number;
  installmentTotal: number;
  firstMonth: string;
  ledgerPage?: string;
  reference?: string;
  rate?: number;
  extras: Extra[];
  status: 'active' | 'completed';
  progress: Progress;
  advanceDue: boolean;
  schedule: {
    no: number;
    month: string;
    amount: number;
    status: 'paid' | 'pending' | 'late' | 'unpaid';
    slipId: string | null;
    slipNo: number | null;
    paidOn: string | null;
  }[];
  slips: Slip[];
  khata: { slipNo: number; paidOn: string; amount: number; before: number; after: number; pending: boolean }[];
  documents: FileRef[];
}

export interface Dashboard {
  month: string;
  totals: {
    thisMonth: number;
    carryForward: number;
    total: number;
    received: number;
    pending: number;
    remaining: number;
    early: number;
    advance: number;
    pendingFromBefore: number;
  };
  plotCounts: { thisMonth: number; carryForward: number; received: number; pending: number; remaining: number };
  owing: { saleId: string; plotCode: string; customer: CustomerRef; thisMonth: number; carryForward: number; total: number }[];
}
