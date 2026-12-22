import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { CustomerFields, formOfCustomer } from '../components/CustomerFields';
import { SlipRows } from '../components/SlipRows';
import { Dialog, FormError, Loading, MoneyBox, Panel, ProgressBar, SubmitButton } from '../components/ui';
import { api } from '../lib/api';
import { cnicText, phoneText, plotName, rupees } from '../lib/format';
import { useLoad, useSave } from '../lib/hooks';
import { useSession } from '../lib/session';
import type { CustomerDetails, CustomerPage as CustomerData } from '../lib/types';

export function CustomerPage() {
  const { id } = useParams();
  const { toast } = useSession();
  const [editing, setEditing] = useState(false);
  const { data: customer, error, reload } = useLoad<CustomerData>(`/plots/customers/${id}`);
  if (!customer) return <Loading error={error} retry={reload} />;
  const { totals } = customer;
  return (
    <div className="stack">
      <section className="panel tint stack">
        <div className="head">
          <h1>{customer.name}</h1>
          <button className="btn small" onClick={() => setEditing(true)}>Edit</button>
        </div>
        <dl className="details">
          {customer.fatherName && <div><dt>Father's name</dt><dd>{customer.fatherName}</dd></div>}
          <div><dt>Phone</dt><dd><a href={`tel:${customer.phone}`}>{phoneText(customer.phone)}</a></dd></div>
          {customer.cnic && <div><dt>CNIC</dt><dd>{cnicText(customer.cnic)}</dd></div>}
          {customer.address && <div><dt>Address</dt><dd>{customer.address}</dd></div>}
        </dl>
        <div className="boxes">
          <MoneyBox en="Total" ur="کل رقم" value={totals.total} />
          <MoneyBox en="Paid" ur="ادا ہو گئی" value={totals.paid} tone="green" />
          {totals.pending > 0 && <MoneyBox en="Pending" ur="تصدیق باقی" value={totals.pending} tone="amber" />}
          <MoneyBox en="Remaining" ur="باقی" value={totals.remaining} tone={totals.remaining ? 'red' : ''} />
        </div>
      </section>
      <Panel en="Plots" ur="پلاٹ">
        <div className="cards">
          {customer.sales.map(({ id: saleId, plot, progress }) => (
            <Link key={saleId} className="card" to={`/sales/${saleId}`}>
              <span className="between">
                <span className="code">{plot.code}</span>
                {progress.overdueCount > 0 && <span className="chip red">{progress.overdueCount} late</span>}
              </span>
              <span className="muted">{plotName(plot)}{plot.area && ` · ${plot.area}`}</span>
              <ProgressBar progress={progress} />
              <span className="between">
                <span><b>{progress.paidCount} / {progress.installmentCount}</b> paid{progress.pendingCount > 0 && <span className="amber"> +{progress.pendingCount} pending</span>}</span>
                <span className="num"><span className="muted">Left</span> <b>{rupees(progress.remainingAmount)}</b></span>
              </span>
            </Link>
          ))}
        </div>
      </Panel>
      <Panel en="Payment history" ur="ادائیگیوں کی تاریخ"><SlipRows slips={customer.slips} /></Panel>
      {editing && <EditCustomer customer={customer} onClose={() => setEditing(false)} onSaved={() => { setEditing(false); toast('Customer saved'); void reload(); }} />}
    </div>
  );
}

function EditCustomer({ customer, onClose, onSaved }: { customer: CustomerDetails; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState(() => formOfCustomer(customer));
  const { saving, error, save } = useSave();
  return (
    <Dialog en="Edit customer" ur="تبدیل کریں" onClose={onClose}>
      <form className="stack" onSubmit={(event) => { event.preventDefault(); void save(async () => { await api.put(`/plots/customers/${customer.id}`, form); onSaved(); }); }}>
        <CustomerFields form={form} onChange={setForm} />
        <FormError message={error} />
        <SubmitButton saving={saving} en="Save" ur="محفوظ کریں" />
      </form>
    </Dialog>
  );
}
