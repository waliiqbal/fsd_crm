import { useRef } from 'react';
import { Link, useParams } from 'react-router';
import { Paper, PaperButtons } from '../components/Paper';
import { Empty, Icon, Label, Loading } from '../components/ui';
import { khataDate, number, phoneText } from '../lib/format';
import { useLoad } from '../lib/hooks';
import type { Sale } from '../lib/types';

type Row = Sale['khata'][number];

/** The office ledger has 22 lines in each half of a page. */
const LINES = 22;
const PAGE_ROWS = LINES * 2;

export function KhataPage() {
  const { id } = useParams();
  const sheets = useRef<HTMLDivElement>(null);
  const { data: sale, error, reload } = useLoad<Sale>(`/plots/sales/${id}`);
  if (!sale) return <Loading error={error} retry={reload} />;
  const pages = Array.from({ length: Math.max(1, Math.ceil(sale.khata.length / PAGE_ROWS)) }, (_, page) =>
    sale.khata.slice(page * PAGE_ROWS, (page + 1) * PAGE_ROWS),
  );
  const pending = sale.khata.filter((row) => row.pending);
  return (
    <div className="stack">
      <div className="btns no-print">
        <Link className="btn" to={`/sales/${sale.id}`} replace><Icon name="back" /><Label en="Plot page" ur="پلاٹ" /></Link>
        <PaperButtons sheets={sheets} fileName={`khata-${sale.plot.code}.pdf`} printLabel="Print khata" />
      </div>
      {pending.length > 0 && (
        <p className="notice no-print">Still waiting for approval: slip {pending.map((row) => row.slipNo).join(', ')}</p>
      )}
      {!sale.khata.length && <div className="no-print"><Empty>No payments yet. Every slip adds a line here.</Empty></div>}
      <div className="papers" ref={sheets}>
        {pages.map((rows, page) => <KhataSheet key={page} sale={sale} rows={rows} page={page} pages={pages.length} />)}
      </div>
    </div>
  );
}

function KhataSheet({ sale, rows, page, pages }: { sale: Sale; rows: Row[]; page: number; pages: number }) {
  const { plot, customer } = sale;
  return (
    <Paper className="khata">
      <div className="khata-page">{sale.ledgerPage ?? plot.code}{pages > 1 && <small> ({page + 1}/{pages})</small>}</div>
      <div className="khata-line">
        <span>رقبہ<b><bdi>{plot.area}</bdi></b></span>
        <span>ریٹ<b>{sale.rate && number(sale.rate)}</b></span>
        <span>کل قیمت<b>{number(sale.installmentTotal)}</b></span>
      </div>
      <div className="khata-line">
        <span>معرفت<b><bdi>{sale.reference}</bdi></b></span>
        <span>قسط<b>{number(sale.monthlyInstallment)}</b></span>
        <span>مدت<b>{sale.installmentCount} ماہ</b></span>
      </div>
      <div className="khata-line">
        <span className="khata-wide">نام خریدار<b><bdi>{customer.name}</bdi>{customer.fatherName && <> ولد <bdi>{customer.fatherName}</bdi></>}</b></span>
        <span>فون<b><bdi dir="ltr">{phoneText(customer.phone)}</bdi></b></span>
      </div>
      <div className="khata-line">
        <span>{plot.type === 'shop' ? 'دوکان نمبر' : 'پلاٹ نمبر'}<b>{plot.plotNo} · فیز {plot.phase} · <bdi dir="ltr">{plot.code}</bdi></b></span>
      </div>
      {sale.extras.length > 0 && (
        <div className="khata-extras">{sale.extras.map((extra, index) => <span key={index}><bdi>{extra.label}</bdi> {number(extra.amount)}</span>)}</div>
      )}
      <div className="khata-tables">
        <KhataTable rows={rows.slice(0, LINES)} />
        <KhataTable rows={rows.slice(LINES)} />
      </div>
    </Paper>
  );
}

const KhataTable = ({ rows }: { rows: Row[] }) => (
  <table>
    <thead><tr><th>تاریخ</th><th>رسید نمبر</th><th>ایڈوانس</th><th>ٹوٹل</th><th>بقایا رقم</th></tr></thead>
    <tbody>
      {Array.from({ length: LINES }, (_, line) => {
        const row = rows[line];
        return row ? (
          <tr key={line}>
            <td><bdi dir="ltr">{khataDate(row.paidOn)}</bdi></td>
            <td>{row.slipNo}</td>
            <td>{number(row.amount)}</td>
            <td>{number(row.before)}</td>
            <td>{number(row.after)}</td>
          </tr>
        ) : (
          <tr key={line}><td /><td /><td /><td /><td /></tr>
        );
      })}
    </tbody>
  </table>
);
