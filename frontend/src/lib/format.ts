const pakistanDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi', year: 'numeric', month: '2-digit', day: '2-digit' });
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const today = (): string => pakistanDate.format(new Date());
export const thisMonth = (): string => today().slice(0, 7);

/** 1200000 -> "12,00,000": lakh grouping, as the office writes it. */
export const number = (value: number): string => value.toLocaleString('en-IN');
export const rupees = (value: number): string => `Rs ${number(value)}`;

export function addMonths(month: string, count: number): string {
  const [year, mon] = month.split('-').map(Number);
  const index = year * 12 + mon - 1 + count;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`;
}

export const monthName = (month: string): string => `${MONTHS[Number(month.slice(5)) - 1]} ${month.slice(0, 4)}`;
export const dateName = (date: string): string => `${Number(date.slice(8))} ${monthName(date.slice(0, 7))}`;
/** 22-12-2026, as on the paper slip. */
export const slipDate = (date: string): string => date.split('-').reverse().join('-');

/** 22-12-26, as in the khata. */
export const khataDate = (date: string): string => slipDate(date.slice(2));

export const phoneText = (phone: string): string => (/^03\d{9}$/.test(phone) ? `${phone.slice(0, 4)}-${phone.slice(4)}` : phone);
export const cnicText = (cnic: string): string => `${cnic.slice(0, 5)}-${cnic.slice(5, 12)}-${cnic.slice(12)}`;

export const plotName = (plot: { phase: number; type: 'plot' | 'shop'; plotNo: string }): string =>
  `Phase ${plot.phase} · ${plot.type === 'shop' ? 'Shop' : 'Plot'} ${plot.plotNo}`;
