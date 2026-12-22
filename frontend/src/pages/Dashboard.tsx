import { useState } from 'react';
import { Link } from 'react-router';
import { Empty, Loading, MoneyBox, MonthNav, PageHead, Panel } from '../components/ui';
import { useLoad } from '../lib/hooks';
import { monthName, number, phoneText, rupees, thisMonth } from '../lib/format';
import type { Dashboard as DashboardData, Payment } from '../lib/types';

const plots = (count: number) => `${count} ${count === 1 ? 'plot' : 'plots'}`;

export function Dashboard() {
  const [month, setMonth] = useState(thisMonth);
  const { data, error, reload } = useLoad<DashboardData>(`/plots/dashboard?month=${month}`);
  const sentBack = useLoad<Payment[]>('/plots/payments/sent-back');

  return (
    <div className="stack">
      <PageHead en="Dashboard" ur="مہینے کا حساب"><MonthNav month={month} onChange={setMonth} /></PageHead>
      {sentBack.data?.length ? <SentBack payments={sentBack.data} /> : null}
      {!data || data.month !== month ? <Loading error={error} retry={reload} /> : <Month data={data} />}
    </div>
  );
}

const SentBack = ({ payments }: { payments: Payment[] }) => (
  <Panel en="Sent back by the owner" ur="مالک نے واپس بھیجی">
    <div className="rows">
      {payments.map((payment) => (
        <Link key={payment.id} to={`/sales/${payment.saleId}`}>
          <span className="grow">
            <span className="name-lg">{payment.customer.name} · {payment.plot.code}</span>
            <span className="red" style={{ display: 'block' }}>{payment.rejectReason}</span>
          </span>
          <b className="num">{rupees(payment.amount)}</b>
        </Link>
      ))}
    </div>
  </Panel>
);

function Month({ data: { month, totals, plotCounts, owing } }: { data: DashboardData }) {
  const alsoReceived = [
    totals.advance > 0 && `plot advances ${rupees(totals.advance)}`,
    totals.early > 0 && `installments of later months ${rupees(totals.early)}`,
  ].filter(Boolean);
  return (
    <>
      <div className="boxes">
        <MoneyBox en="This month" ur="اس مہینے کی قسطیں" value={totals.thisMonth} note={plots(plotCounts.thisMonth)} />
        <MoneyBox en="Carry forward" ur="پچھلا بقایا" value={totals.carryForward} note={plots(plotCounts.carryForward)} />
        <MoneyBox en="Total to collect" ur="کل وصول کرنا ہے" value={totals.total} tone="strong" />
        <MoneyBox en="Received" ur="وصول ہو گیا" value={totals.received} note="Approved" tone="green" />
        <MoneyBox en="Pending" ur="تصدیق باقی" value={totals.pending} note="Waiting for approval" tone="amber" />
        <MoneyBox en="Remaining" ur="باقی" value={totals.remaining} note={plots(plotCounts.remaining)} tone="red" />
      </div>
      {alsoReceived.length > 0 && <p className="muted">Also collected in {monthName(month)}, not counted above: {alsoReceived.join(' and ')}.</p>}
      {totals.pendingFromBefore > 0 && (
        <p className="muted">{rupees(totals.pendingFromBefore)} from earlier months is still waiting for approval. <Link to="/slips">See slips</Link></p>
      )}
      <Panel en="Who still owes" ur="کس سے لینی ہے" action={<b className="red num">{rupees(totals.remaining)}</b>}>
        {owing.length ? (
          <table className="table">
            <thead><tr><th>Customer</th><th>This month</th><th>Carry fwd</th><th>Total</th></tr></thead>
            <tbody>
              {owing.map((row) => (
                <tr key={row.saleId}>
                  <td>
                    <Link to={`/sales/${row.saleId}`}><b>{row.customer.name}</b></Link>
                    <div className="muted">{row.plotCode} · <a href={`tel:${row.customer.phone}`}>{phoneText(row.customer.phone)}</a></div>
                  </td>
                  <td>{number(row.thisMonth)}</td>
                  <td>{number(row.carryForward)}</td>
                  <td><b className="red">{number(row.total)}</b></td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <Empty>{totals.total ? 'Everyone has paid' : `Nothing to collect in ${monthName(month)}`}</Empty>
        )}
      </Panel>
    </>
  );
}
