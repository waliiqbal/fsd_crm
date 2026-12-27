import { useEffect, useId, useRef, type InputHTMLAttributes, type ReactNode } from 'react';
import { addMonths, monthName, number } from '../lib/format';
import type { PaymentStatus, Progress } from '../lib/types';

const ICONS = {
  chart: 'M3 20h18M6 20v-7M11 20V5M16 20v-10M21 20v-4',
  plot: 'M2 20h20M4 20l2.5-7h11l2.5 7M12 13V4l6 2.5L12 9',
  people: 'M9 4.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7M2.5 20c.8-4 3.4-6 6.5-6s5.7 2 6.5 6M16 4.8a3.3 3.3 0 0 1 0 6.4M18 14.5c2 .8 3.2 2.6 3.6 5.5',
  slip: 'M6 2.5h8l5 5V21.5H6zM14 2.5v5h5M9 13h7M9 17h7',
  shield: 'M12 2.5l8 3v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10v-6zM8.5 12l2.5 2.5 4.5-5',
  gear: 'M12 8.8a3.2 3.2 0 1 0 0 6.4 3.2 3.2 0 0 0 0-6.4M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1',
  back: 'M15 4l-8 8 8 8',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  print: 'M6 9V3h12v6M6 17H3v-7h18v7h-3M6 14h12v7H6z',
  search: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13M15.5 15.5L21 21',
  download: 'M12 4v12M7 11l5 5 5-5M4 20h16',
  check: 'M4 12.5l5 5L20 6.5',
  close: 'M6 6l12 12M18 6L6 18',
  upload: 'M12 16V4M7 9l5-5 5 5M4 16v4h16v-4',
};
export type IconName = keyof typeof ICONS;

export const Icon = ({ name }: { name: IconName }) => (
  <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
    <path d={ICONS[name]} />
  </svg>
);

/** English first, with a small Urdu helper. */
export const Label = ({ en, ur }: { en: ReactNode; ur: string }) => (
  <>
    <span>{en}</span>{' '}
    <span className="ur" lang="ur">{ur}</span>
  </>
);

export const PageHead = ({ en, ur, children }: { en: string; ur: string; children?: ReactNode }) => (
  <div className="head">
    <h1 className="stacked"><Label en={en} ur={ur} /></h1>
    {children && <div className="btns">{children}</div>}
  </div>
);

export const Panel = ({ en, ur, action, children }: { en: string; ur: string; action?: ReactNode; children: ReactNode }) => (
  <section className="panel">
    <div className="head"><h2><Label en={en} ur={ur} /></h2>{action}</div>
    {children}
  </section>
);

export const MoneyBox = ({ en, ur, value, note, tone = '' }: { en: string; ur: string; value: number; note?: string; tone?: string }) => (
  <div className={`box ${tone === 'strong' ? 'strong' : ''}`}>
    <div className="name"><Label en={en} ur={ur} /></div>
    <b className={`num ${tone}`}>{number(value)}</b>
    {note && <small>{note}</small>}
  </div>
);

export const Empty = ({ children }: { children: ReactNode }) => <div className="empty">{children}</div>;

/** Shows the error or a loading line until the data is there. */
export const Loading = ({ error, retry }: { error?: string; retry: () => void }) =>
  error ? (
    <div className="notice bad"><span>{error}</span><button className="btn small" onClick={retry}>Try again</button></div>
  ) : (
    <Empty>Loading…</Empty>
  );

const STATUS: Record<PaymentStatus, [text: string, tone: string]> = {
  pending: ['Pending', 'amber'],
  approved: ['Paid', 'green'],
  rejected: ['Rejected', 'red'],
};
export const StatusChip = ({ status }: { status: PaymentStatus }) => <span className={`chip ${STATUS[status][1]}`}>{STATUS[status][0]}</span>;

export const ProgressBar = ({ progress }: { progress: Progress }) => (
  <div className="bar" aria-hidden="true">
    <i style={{ width: `${(progress.paidAmount / progress.total) * 100}%` }} />
    <i style={{ width: `${(progress.pendingAmount / progress.total) * 100}%` }} />
  </div>
);

export const Pager = ({ page, pages, onChange }: { page: number; pages: number; onChange: (page: number) => void }) =>
  pages > 1 ? (
    <div className="pager">
      <button className="icon-btn" aria-label="Previous page" disabled={page <= 1} onClick={() => onChange(page - 1)}><Icon name="back" /></button>
      <span>Page {page} of {pages}</span>
      <button className="icon-btn flip" aria-label="Next page" disabled={page >= pages} onClick={() => onChange(page + 1)}><Icon name="back" /></button>
    </div>
  ) : null;

export const MonthNav = ({ month, onChange }: { month: string; onChange: (month: string) => void }) => (
  <div className="month-nav">
    <button className="icon-btn" aria-label="Previous month" onClick={() => onChange(addMonths(month, -1))}><Icon name="back" /></button>
    <b aria-live="polite">{monthName(month)}</b>
    <button className="icon-btn flip" aria-label="Next month" onClick={() => onChange(addMonths(month, 1))}><Icon name="back" /></button>
  </div>
);

export const SearchBox = ({ value, onChange, placeholder }: { value: string; onChange: (value: string) => void; placeholder: string }) => (
  <label className="search">
    <Icon name="search" />
    <input type="search" value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} aria-label={placeholder} />
  </label>
);

export function Segments<T extends string>({ value, options, onChange }: {
  value: T;
  options: { value: T; label: string; count?: number }[];
  onChange: (value: T) => void;
}) {
  return (
    <div className="seg">
      {options.map((option) => (
        <button key={option.value} type="button" aria-pressed={option.value === value} onClick={() => onChange(option.value)}>
          {option.label} {option.count !== undefined && <span className="count">{option.count}</span>}
        </button>
      ))}
    </div>
  );
}

export const Field = ({ en, ur, hint, children }: { en: string; ur: string; hint?: ReactNode; children: ReactNode }) => (
  <label className="field">
    <span><Label en={en} ur={ur} /></span>
    {children}
    {hint && <small>{hint}</small>}
  </label>
);

type InputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'> & {
  en: string;
  ur: string;
  hint?: ReactNode;
  value: string;
  onChange: (value: string) => void;
};

export const TextField = ({ en, ur, hint, value, onChange, ...input }: InputProps) => (
  <Field en={en} ur={ur} hint={hint}>
    <input value={value} onChange={(event) => onChange(event.target.value)} {...input} />
  </Field>
);

/** Whole rupees. The grouped amount below helps to spot a missing or extra zero. */
export const NumberField = ({ onChange, hint, value, ...props }: InputProps) => (
  <TextField
    {...props}
    value={value}
    inputMode="numeric"
    autoComplete="off"
    onChange={(text) => onChange(text.replace(/\D/g, '').slice(0, 11))}
    hint={hint ?? (Number(value) >= 1000 ? `= ${number(Number(value))}` : undefined)}
  />
);

export function SelectField<T extends string>({ en, ur, value, options, onChange, hint }: {
  en: string;
  ur: string;
  value: T;
  options: [value: T, label: string][];
  onChange: (value: T) => void;
  hint?: ReactNode;
}) {
  return (
    <Field en={en} ur={ur} hint={hint}>
      <select value={value} onChange={(event) => onChange(event.target.value as T)}>
        {options.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select>
    </Field>
  );
}

export function Dialog({ en, ur, onClose, children }: { en: string; ur: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const title = useId();
  useEffect(() => {
    const dialog = ref.current!;
    if (!dialog.open) dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog ref={ref} aria-labelledby={title} onCancel={(event) => { event.preventDefault(); onClose(); }}>
      <div className="dialog-head">
        <h2 id={title}><Label en={en} ur={ur} /></h2>
        <button type="button" className="icon-btn" aria-label="Close" onClick={onClose}><Icon name="close" /></button>
      </div>
      <div className="dialog-body stack">{children}</div>
    </dialog>
  );
}

export const FormError = ({ message }: { message: string }) => (message ? <p className="error" role="alert">{message}</p> : null);

export const SubmitButton = ({ saving, en, ur }: { saving: boolean; en: string; ur: string }) => (
  <button className="btn primary big" disabled={saving}>{saving ? 'Saving…' : <Label en={en} ur={ur} />}</button>
);
