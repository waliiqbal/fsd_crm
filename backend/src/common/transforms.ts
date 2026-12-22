import { Transform } from 'class-transformer';

const onString = (fn: (value: string) => string) =>
  Transform(({ value }) => (typeof value === 'string' ? fn(value) : value));

export const Trim = () => onString((v) => v.trim());
export const Normalize = (fn: (value: string) => string) => onString((v) => fn(v.trim()));
/** An empty form field means "not given". */
export const EmptyToUndefined = () =>
  Transform(({ value }) => (typeof value === 'string' && !value.trim() ? undefined : value));
