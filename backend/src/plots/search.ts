type Field = string | null | undefined;

/** Matches words anywhere in the text fields, or digits (ignoring dashes and +92) in the number fields. */
export function matcher(query = '') {
  const text = query.trim().toLowerCase();
  const digits = /^[\d\s+()-]+$/.test(text) ? text.replace(/\D/g, '').replace(/^92(?=\d{10}$)/, '0') : '';
  return (texts: Field[], numbers: Field[] = []): boolean =>
    !text ||
    texts.some((field) => field?.toLowerCase().includes(text)) ||
    (digits.length >= 3 && numbers.some((field) => field?.includes(digits)));
}
