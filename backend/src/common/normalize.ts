/** 0300-1234567, +92 300 1234567 and 923001234567 all become 03001234567. */
export function normalizePhone(value: string): string {
  const digits = value.replace(/\D/g, '');
  if (digits.startsWith('0092')) return '0' + digits.slice(4);
  if (digits.startsWith('92') && digits.length === 12) return '0' + digits.slice(2);
  return digits;
}

export const normalizeCnic = (value: string): string => value.replace(/\D/g, '');

/** One bank transaction ID typed with different spacing or case is still the same ID. */
export const normalizeTid = (value: string): string => value.replace(/\s+/g, '').toUpperCase();

/** "012" -> "12", "12-a" -> "12-A". */
export const normalizePlotNo = (value: string): string =>
  value.replace(/\s+/g, '').toUpperCase().replace(/^0+(?=\d)/, '');
