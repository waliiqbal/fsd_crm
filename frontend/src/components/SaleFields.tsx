import { addMonths, number, rupees, thisMonth, today } from '../lib/format';
import type { Extra, PlotType, Sale } from '../lib/types';
import { Icon, NumberField, Panel, SelectField, TextField } from './ui';

export interface SaleForm {
  phase: '1' | '2';
  type: PlotType;
  plotNo: string;
  area: string;
  actualPrice: string;
  advance: string;
  installmentCount: string;
  monthlyInstallment: string;
  firstMonth: string;
  saleDate: string;
  ledgerPage: string;
  reference: string;
  rate: string;
  extras: { label: string; amount: string }[];
}

export const newSaleForm = (): SaleForm => ({
  phase: '1', type: 'plot', plotNo: '', area: '', actualPrice: '', advance: '', installmentCount: '', monthlyInstallment: '',
  firstMonth: addMonths(thisMonth(), 1), saleDate: today(), ledgerPage: '', reference: '', rate: '', extras: [],
});

export const formOfSale = (sale: Sale): SaleForm => ({
  phase: String(sale.plot.phase) as '1' | '2',
  type: sale.plot.type,
  plotNo: sale.plot.plotNo,
  area: sale.plot.area ?? '',
  actualPrice: String(sale.actualPrice),
  advance: String(sale.advance),
  installmentCount: String(sale.installmentCount),
  monthlyInstallment: String(sale.monthlyInstallment),
  firstMonth: sale.firstMonth,
  saleDate: sale.saleDate,
  ledgerPage: sale.ledgerPage ?? '',
  reference: sale.reference ?? '',
  rate: String(sale.rate ?? ''),
  extras: sale.extras.map((extra) => ({ label: extra.label, amount: String(extra.amount) })),
});

export const saleBody = (form: SaleForm) => ({
  ...form,
  phase: Number(form.phase),
  actualPrice: Number(form.actualPrice),
  advance: Number(form.advance),
  rate: Number(form.rate) || undefined,
  installmentCount: Number(form.installmentCount),
  monthlyInstallment: Number(form.monthlyInstallment),
  extras: form.extras
    .filter((extra) => extra.label.trim() || extra.amount)
    .map((extra): Extra => ({ label: extra.label, amount: Number(extra.amount) })),
});

export function SaleFields({ form, onChange }: { form: SaleForm; onChange: (form: SaleForm) => void }) {
  const set = <K extends keyof SaleForm>(key: K) => (value: SaleForm[K]) => onChange({ ...form, [key]: value });
  const setExtra = (index: number, change: Partial<SaleForm['extras'][number]>) =>
    set('extras')(form.extras.map((extra, i) => (i === index ? { ...extra, ...change } : extra)));

  const advance = Number(form.advance);
  const count = Number(form.installmentCount);
  const monthly = Number(form.monthlyInstallment);
  const total = advance + count * monthly;
  const difference = total - Number(form.actualPrice);

  return (
    <>
      <Panel en="Plot" ur="پلاٹ">
        <div className="fields">
          <SelectField en="Town phase" ur="فیز" value={form.phase} onChange={set('phase')} options={[['1', 'Phase 1'], ['2', 'Phase 2']]} />
          <SelectField en="Type" ur="قسم" value={form.type} onChange={set('type')} options={[['plot', 'Plot'], ['shop', 'Shop']]} />
          <TextField
            en="Plot / shop number" ur="نمبر" value={form.plotNo} onChange={set('plotNo')} required autoComplete="off"
            hint={form.plotNo.trim() && `Code: P${form.phase}-${form.type === 'shop' ? 'S' : ''}${form.plotNo.replace(/\s+/g, '').toUpperCase().replace(/^0+(?=\d)/, '')}`}
          />
          <TextField en="Area" ur="رقبہ" value={form.area} onChange={set('area')} placeholder="5 marla" />
          <NumberField en="Actual price" ur="اصل قیمت" value={form.actualPrice} onChange={set('actualPrice')} required />
          <NumberField en="Rate per marla (optional)" ur="ریٹ" value={form.rate} onChange={set('rate')} />
          <TextField en="Sale date" ur="تاریخ" type="date" max={today()} value={form.saleDate} onChange={set('saleDate')} required />
          <TextField en="Ledger page (optional)" ur="کھاتہ صفحہ" value={form.ledgerPage} onChange={set('ledgerPage')} />
          <TextField en="Reference (optional)" ur="معرفت" value={form.reference} onChange={set('reference')} />
        </div>
      </Panel>
      <Panel en="Installment plan" ur="قسطوں کا پلان">
        <div className="stack">
          <div className="fields">
            <NumberField en="Advance" ur="بیعانہ" value={form.advance} onChange={set('advance')} placeholder="0" />
            <NumberField en="Number of installments" ur="کتنی قسطیں" value={form.installmentCount} onChange={set('installmentCount')} required />
            <NumberField en="Monthly installment" ur="ماہانہ قسط" value={form.monthlyInstallment} onChange={set('monthlyInstallment')} required />
            <TextField en="First installment month" ur="پہلی قسط کا مہینہ" type="month" min={form.saleDate.slice(0, 7)} value={form.firstMonth} onChange={set('firstMonth')} required />
          </div>
          {count > 0 && monthly > 0 && (
            <div className="sum">
              <span className="muted">{number(advance)} + {count} × {number(monthly)}</span>
              <b>{rupees(total)}</b>
              {Number(form.actualPrice) > 0 && (
                <span className={difference < 0 ? 'red' : ''}>
                  {difference === 0 ? 'Same as the actual price' : `${rupees(Math.abs(difference))} ${difference > 0 ? 'more' : 'less'} than the actual price`}
                </span>
              )}
            </div>
          )}
          {form.extras.map((extra, index) => (
            <div className="fields" key={index}>
              <TextField en="Extra charge" ur="اضافی خرچہ" placeholder="Gas, wiring" value={extra.label} onChange={(label) => setExtra(index, { label })} />
              <NumberField en="Amount" ur="رقم" value={extra.amount} onChange={(amount) => setExtra(index, { amount })} />
            </div>
          ))}
          <button type="button" className="btn small" onClick={() => set('extras')([...form.extras, { label: '', amount: '' }])}>
            <Icon name="plus" /> Extra charge, like gas or wiring
          </button>
        </div>
      </Panel>
    </>
  );
}
