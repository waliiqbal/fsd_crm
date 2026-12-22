import { useState } from 'react';
import { Link } from 'react-router';
import { FileLink } from '../components/files';
import { NO_PAYMENT, PaymentFields } from '../components/PaymentFields';
import { SlipRows } from '../components/SlipRows';
import { Dialog, Empty, FormError, Icon, Label, Loading, MonthNav, PageHead, Pager, Panel, SearchBox, Segments, SubmitButton, TextField } from '../components/ui';
import { api, query } from '../lib/api';
import { dateName, monthName, rupees, thisMonth } from '../lib/format';
import { useDelayed, useLoad, useSave } from '../lib/hooks';
import { useSession } from '../lib/session';
import type { Page, Payment, PaymentStatus, Slip } from '../lib/types';

export function Slips() {
  const { isOwner } = useSession();
  const [version, setVersion] = useState(0);
  return (
    <div className="stack">
      <PageHead en={isOwner ? 'Approve payments' : 'Slips'} ur={isOwner ? 'ادائیگی کی تصدیق' : 'رسیدیں'} />
      <Waiting onDecided={() => setVersion(version + 1)} />
      <AllSlips key={version} />
    </div>
  );
}

function Waiting({ onDecided }: { onDecided: () => void }) {
  const { isOwner, toast } = useSession();
  const { data, error, reload } = useLoad<Payment[]>('/plots/payments/pending');
  const [rejecting, setRejecting] = useState<Payment | null>(null);
  const [editing, setEditing] = useState<Payment | null>(null);
  const { saving, save, error: approveError } = useSave();

  const decided = (message: string) => {
    toast(message);
    setRejecting(null);
    void reload();
    onDecided();
    window.dispatchEvent(new Event('payments-changed'));
  };
  const total = data?.reduce((sum, payment) => sum + payment.amount, 0) ?? 0;

  return (
    <Panel en="Waiting" ur="تصدیق باقی" action={data && <b className="amber num">{data.length} · {rupees(total)}</b>}>
      {isOwner && <p className="muted">Check the amount in your bank account, then approve.</p>}
      <FormError message={approveError} />
      {!data ? <Loading error={error} retry={reload} /> : data.length ? (
        <div className="rows">
          {data.map((payment) => (
            <div key={payment.id} style={{ flexWrap: 'wrap' }}>
              <div className="grow" style={{ flexBasis: 220 }}>
                <div className="name-lg"><Link to={`/sales/${payment.saleId}`}>{payment.customer.name}</Link> · {payment.plot.code}</div>
                <div>{payment.kind === 'advance' ? 'Advance' : payment.months.map(monthName).join(', ')}</div>
                <div className="muted">{dateName(payment.paidOn)} · by {payment.takenBy}</div>
                <div>TID: <b>{payment.tid ?? 'not entered'}</b> {payment.screenshot && <>· <FileLink file={payment.screenshot} /></>}</div>
              </div>
              <b className="num" style={{ fontSize: 22 }}>{rupees(payment.amount)}</b>
              <div className="btns">
                {isOwner && (
                  <>
                    <button className="btn primary" disabled={saving} onClick={() => save(async () => { await api.post(`/plots/payments/${payment.id}/approve`); decided('Approved. Marked as Paid'); })}>
                      <Icon name="check" /><Label en="Approve" ur="تصدیق" />
                    </button>
                    <button className="btn danger" disabled={saving} onClick={() => setRejecting(payment)}><Label en="Reject" ur="مسترد" /></button>
                  </>
                )}
                <button className="btn" onClick={() => setEditing(payment)}>{payment.tid ? 'Change TID' : 'Add TID'}</button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <Empty>Nothing is waiting</Empty>
      )}
      {rejecting && <Reject payment={rejecting} onClose={() => setRejecting(null)} onDone={() => decided('Rejected and sent back to staff')} />}
      {editing && <EditTid payment={editing} onClose={() => setEditing(null)} onDone={() => { setEditing(null); toast('Saved'); void reload(); }} />}
    </Panel>
  );
}

function Reject({ payment, onClose, onDone }: { payment: Payment; onClose: () => void; onDone: () => void }) {
  const [reason, setReason] = useState('');
  const { saving, error, save } = useSave();
  return (
    <Dialog en="Reject payment" ur="مسترد کریں" onClose={onClose}>
      <form className="stack" onSubmit={(event) => { event.preventDefault(); void save(async () => { await api.post(`/plots/payments/${payment.id}/reject`, { reason }); onDone(); }); }}>
        <p>{payment.customer.name} · {payment.plot.code} · <b>{rupees(payment.amount)}</b></p>
        <TextField en="Reason for staff" ur="وجہ" value={reason} onChange={setReason} placeholder="Money not in the account" hint="The installment becomes unpaid again" required />
        <FormError message={error} />
        <SubmitButton saving={saving} en="Reject" ur="مسترد کریں" />
      </form>
    </Dialog>
  );
}

function EditTid({ payment, onClose, onDone }: { payment: Payment; onClose: () => void; onDone: () => void }) {
  const [details, setDetails] = useState({ ...NO_PAYMENT, tid: payment.tid ?? '', screenshot: payment.screenshot });
  const { saving, error, save } = useSave();
  return (
    <Dialog en="Transaction ID" ur="ٹرانزیکشن نمبر" onClose={onClose}>
      <form
        className="stack"
        onSubmit={(event) => {
          event.preventDefault();
          void save(async () => {
            await api.patch(`/plots/payments/${payment.id}`, { tid: details.tid, screenshotId: details.screenshot?.id });
            onDone();
          });
        }}
      >
        <PaymentFields value={details} onChange={setDetails} transferOnly />
        <FormError message={error} />
        <SubmitButton saving={saving} en="Save" ur="محفوظ کریں" />
      </form>
    </Dialog>
  );
}

function AllSlips() {
  const [month, setMonth] = useState(thisMonth);
  const [status, setStatus] = useState<'' | PaymentStatus>('');
  const [text, setText] = useState('');
  const [page, setPage] = useState(1);
  const q = useDelayed(text);
  const { data, error, reload } = useLoad<Page<Slip> & { amount: number }>(`/plots/slips${query({ month, status, q, page })}`);
  const first = <T,>(set: (value: T) => void) => (value: T) => { set(value); setPage(1); };
  return (
    <Panel en="Slips of the month" ur="مہینے کی رسیدیں" action={<MonthNav month={month} onChange={first(setMonth)} />}>
      <div className="stack">
        <SearchBox value={text} onChange={first(setText)} placeholder="Customer, plot code or slip number" />
        <Segments
          value={status} onChange={first(setStatus)}
          options={[{ value: '', label: 'All' }, { value: 'approved', label: 'Paid' }, { value: 'pending', label: 'Pending' }, { value: 'rejected', label: 'Rejected' }]}
        />
        {error || !data ? <Loading error={error} retry={reload} /> : (
          <>
            {data.total > 0 && <p className="muted">{data.total} {data.total === 1 ? 'slip' : 'slips'} · {rupees(data.amount)}</p>}
            <SlipRows slips={data.items} showCustomer />
            <Pager page={data.page} pages={data.pages} onChange={setPage} />
          </>
        )}
      </div>
    </Panel>
  );
}
