import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { FileLink, UploadButton } from '../components/files';
import { NO_PAYMENT, PaymentFields, paymentBody } from '../components/PaymentFields';
import { formOfSale, saleBody, SaleFields } from '../components/SaleFields';
import { SlipRows } from '../components/SlipRows';
import { Dialog, Empty, FormError, Icon, Label, Loading, MoneyBox, Panel, ProgressBar, SubmitButton, TextField } from '../components/ui';
import { api } from '../lib/api';
import { dateName, monthName, number, phoneText, plotName, rupees, today } from '../lib/format';
import { useLoad, useSave } from '../lib/hooks';
import { useSession } from '../lib/session';
import type { Sale } from '../lib/types';

type Open = 'installments' | 'advance' | 'edit' | null;

const ROW_STATUS: Record<Sale['schedule'][number]['status'], [text: string, tone: string]> = {
  paid: ['Paid', 'green'],
  pending: ['Pending', 'amber'],
  late: ['Late', 'red'],
  unpaid: ['Not paid', ''],
};

export function SalePage() {
  const { id } = useParams();
  const { isOwner, toast } = useSession();
  const { data: sale, error, reload } = useLoad<Sale>(`/plots/sales/${id}`);
  const [open, setOpen] = useState<Open>(null);
  if (!sale) return <Loading error={error} retry={reload} />;

  const { progress, customer } = sale;
  const unpaid = sale.schedule.filter((row) => !row.slipId);
  return (
    <div className="stack">
      <section className="panel tint stack">
        <div className="head">
          <div>
            <h1>{sale.plot.code}</h1>
            <div className="muted">{plotName(sale.plot)}{sale.plot.area && ` · ${sale.plot.area}`}</div>
          </div>
          {sale.status === 'completed' ? <span className="chip green">Fully paid</span>
            : progress.overdueCount > 0 && <span className="chip red">{progress.overdueCount} late</span>}
        </div>
        <div>
          <Link className="name-lg" to={`/customers/${customer.id}`}>{customer.name}</Link>
          <div className="muted">{customer.fatherName && <>s/o <bdi>{customer.fatherName}</bdi> · </>}<a href={`tel:${customer.phone}`}>{phoneText(customer.phone)}</a></div>
        </div>
        <ProgressBar progress={progress} />
        <div><b>{progress.paidCount} / {progress.installmentCount}</b> installments paid{progress.pendingCount > 0 && <span className="amber"> +{progress.pendingCount} pending</span>}</div>
        <div className="boxes">
          <MoneyBox en="Total" ur="کل رقم" value={progress.total} />
          <MoneyBox en="Paid" ur="ادا ہو گئی" value={progress.paidAmount} tone="green" />
          {progress.pendingAmount > 0 && <MoneyBox en="Pending" ur="تصدیق باقی" value={progress.pendingAmount} tone="amber" />}
          <MoneyBox en="Remaining" ur="باقی" value={progress.remainingAmount} tone={progress.remainingAmount ? 'red' : ''} />
        </div>
        <div className="btns">
          {sale.advanceDue && <button className="btn primary big" onClick={() => setOpen('advance')}><Label en="Receive advance" ur="بیعانہ وصول کریں" /></button>}
          {unpaid.length > 0 && <button className="btn primary big" onClick={() => setOpen('installments')}><Label en="Receive installment" ur="قسط وصول کریں" /></button>}
          <Link className="btn big" to={`/sales/${sale.id}/khata`}><Icon name="slip" /><Label en="Open khata" ur="کھاتہ دیکھیں" /></Link>
        </div>
      </section>

      <Panel en="Sale details" ur="تفصیل" action={isOwner && <button className="btn small" onClick={() => setOpen('edit')}>Edit</button>}>
        <dl className="details">
          <div><dt>Sale date</dt><dd>{dateName(sale.saleDate)}</dd></div>
          <div><dt>Actual price</dt><dd>{rupees(sale.actualPrice)}</dd></div>
          <div><dt>Advance</dt><dd>{rupees(sale.advance)}</dd></div>
          <div><dt>Installments</dt><dd>{sale.installmentCount} × {number(sale.monthlyInstallment)}</dd></div>
          <div><dt>Above actual price</dt><dd>{rupees(sale.installmentTotal - sale.actualPrice)}</dd></div>
          {sale.ledgerPage && <div><dt>Ledger page</dt><dd>{sale.ledgerPage}</dd></div>}
          {sale.rate && <div><dt>Rate per marla</dt><dd>{rupees(sale.rate)}</dd></div>}
          {sale.reference && <div><dt>Reference</dt><dd>{sale.reference}</dd></div>}
          {sale.extras.map((extra, index) => <div key={index}><dt>{extra.label}</dt><dd>{rupees(extra.amount)}</dd></div>)}
        </dl>
      </Panel>

      <Panel en="Slips" ur="رسیدیں"><SlipRows slips={sale.slips} /></Panel>

      <Panel en="All installments" ur="ساری قسطیں">
        <table className="table">
          <thead><tr><th>Month</th><th>Amount</th><th>Status</th></tr></thead>
          <tbody>
            {sale.schedule.map((row) => (
              <tr key={row.month}>
                <td><span className="muted">{row.no}.</span> <b>{monthName(row.month)}</b></td>
                <td>{number(row.amount)}</td>
                <td>
                  <span className={`chip ${ROW_STATUS[row.status][1]}`}>{ROW_STATUS[row.status][0]}</span>
                  {row.slipId && <div className="muted"><Link to={`/slips/${row.slipId}/print`}>Slip {row.slipNo}</Link></div>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>

      <Panel en="Plot documents" ur="پلاٹ کے کاغذات">
        <div className="stack">
          {sale.documents.length ? sale.documents.map((file) => <FileLink key={file.id} file={file} />) : <Empty>No documents yet</Empty>}
          <UploadButton
            business="plots" multiple en="Add photos or PDF" ur="کاغذ لگائیں"
            onUploaded={async (files) => {
              await api.post(`/plots/sales/${sale.id}/documents`, { documentIds: files.map((file) => file.id) });
              toast('Documents saved');
              void reload();
            }}
          />
        </div>
      </Panel>

      {(open === 'installments' || open === 'advance') && <Receive sale={sale} kind={open} onClose={() => { setOpen(null); void reload(); }} />}
      {open === 'edit' && <EditSale sale={sale} onClose={() => setOpen(null)} onSaved={() => { setOpen(null); toast('Sale saved'); void reload(); }} />}
    </div>
  );
}

function Receive({ sale, kind, onClose }: { sale: Sale; kind: 'installments' | 'advance'; onClose: () => void }) {
  const navigate = useNavigate();
  const unpaid = sale.schedule.filter((row) => !row.slipId);
  const [count, setCount] = useState(1);
  const [paidOn, setPaidOn] = useState(today);
  const [payment, setPayment] = useState(NO_PAYMENT);
  const { saving, error, save } = useSave();
  const months = unpaid.slice(0, count).map((row) => row.month);
  const amount = kind === 'advance' ? sale.advance : count * sale.monthlyInstallment;

  return (
    <Dialog en={kind === 'advance' ? 'Receive advance' : 'Receive installment'} ur={kind === 'advance' ? 'بیعانہ وصول کریں' : 'قسط وصول کریں'} onClose={onClose}>
      <form
        className="stack"
        onSubmit={(event) => {
          event.preventDefault();
          void save(async () => {
            const { paymentId } = await api.post<{ paymentId: string }>(`/plots/sales/${sale.id}/${kind}`, {
              ...paymentBody(payment), paidOn, ...(kind === 'installments' && { months }),
            });
            await navigate(`/payments/${paymentId}/print`, { state: { saleId: sale.id } });
          });
        }}
      >
        <p><b>{sale.customer.name}</b> · {sale.plot.code}</p>
        {kind === 'installments' && (
          <>
            <div className="between">
              <span><Label en="How many installments" ur="کتنی قسطیں" /></span>
              <div className="stepper">
                <button type="button" className="icon-btn" aria-label="One less" disabled={count <= 1} onClick={() => setCount(count - 1)}><Icon name="minus" /></button>
                <b aria-live="polite">{count}</b>
                <button type="button" className="icon-btn" aria-label="One more" disabled={count >= unpaid.length} onClick={() => setCount(count + 1)}><Icon name="plus" /></button>
              </div>
            </div>
            <div className="btns">{months.map((month) => <span className="chip blue" key={month}>{monthName(month)}</span>)}</div>
          </>
        )}
        <div className="sum">
          <span className="muted">{kind === 'advance' ? 'Advance' : `${count} × ${number(sale.monthlyInstallment)} · ${count} ${count === 1 ? 'slip' : 'slips'}`}</span>
          <b>{rupees(amount)}</b>
        </div>
        <TextField en="Payment date" ur="ادائیگی کی تاریخ" type="date" min={sale.saleDate} max={today()} value={paidOn} onChange={setPaidOn} required />
        <PaymentFields value={payment} onChange={setPayment} />
        <FormError message={error} />
        <SubmitButton saving={saving} en="Save and make slip" ur="محفوظ کریں اور رسید بنائیں" />
      </form>
    </Dialog>
  );
}

function EditSale({ sale, onClose, onSaved }: { sale: Sale; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState(() => formOfSale(sale));
  const { saving, error, save } = useSave();
  return (
    <Dialog en="Edit sale" ur="تبدیل کریں" onClose={onClose}>
      <form className="stack" onSubmit={(event) => { event.preventDefault(); void save(async () => { await api.put(`/plots/sales/${sale.id}`, saleBody(form)); onSaved(); }); }}>
        <p className="muted">Once slips are made, the plot, dates and amounts on them stay locked.</p>
        <SaleFields form={form} onChange={setForm} />
        <FormError message={error} />
        <SubmitButton saving={saving} en="Save" ur="محفوظ کریں" />
      </form>
    </Dialog>
  );
}
