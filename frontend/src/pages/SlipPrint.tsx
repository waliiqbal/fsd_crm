import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { Icon, Label, Loading } from '../components/ui';
import { number, slipDate } from '../lib/format';
import { useLoad } from '../lib/hooks';
import { useSession } from '../lib/session';
import type { PrintedSlip, Settings } from '../lib/types';
import { monthInUrdu, rupeesInUrdu } from '../lib/urdu';

export function SlipPrint({ source }: { source: 'slips' | 'payments' }) {
  const { id } = useParams();
  const { settings } = useSession();
  const navigate = useNavigate();
  const { state } = useLocation() as { state: { saleId?: string } | null };
  const { data: slips, error, reload } = useLoad<PrintedSlip[]>(`/plots/${source}/${id}/print`);
  if (!slips) return <Loading error={error} retry={reload} />;
  return (
    <div className="stack">
      <div className="btns no-print">
        {state?.saleId ? (
          <Link className="btn" to={`/sales/${state.saleId}`} replace><Icon name="back" /><Label en="Plot page" ur="پلاٹ" /></Link>
        ) : (
          <button className="btn" onClick={() => navigate(-1)}><Icon name="back" /><Label en="Back" ur="واپس" /></button>
        )}
        <button className="btn primary" onClick={() => window.print()}>
          <Icon name="print" /><Label en={slips.length > 1 ? `Print ${slips.length} slips` : 'Print slip'} ur="پرنٹ کریں" />
        </button>
      </div>
      <div className="slips">{slips.map((slip) => <PaperSlip key={slip.id} slip={slip} settings={settings} />)}</div>
    </div>
  );
}

function PaperSlip({ slip, settings }: { slip: PrintedSlip; settings: Settings }) {
  const { plot, customer } = slip;
  return (
    <article className="slip" dir="rtl" lang="ur">
      <header className="slip-head">
        <div className="slip-name">{settings.businessNameUrdu || settings.businessName}</div>
        <div className="slip-phase">فیز {plot.phase}</div>
        {(settings.address || settings.phone) && (
          <div className="slip-address">{settings.address} {settings.phone && <>فون: <bdi dir="ltr">{settings.phone}</bdi></>}</div>
        )}
      </header>
      <div className="slip-line">
        <span><i>رسید نمبر</i><b className="slip-no" dir="ltr">{slip.slipNo}</b></span>
        <span><i>قسط ماہ</i><b>{slip.month ? `${monthInUrdu(slip.month)} (${slip.installmentNo} / ${slip.installmentCount})` : 'بیعانہ'}</b></span>
      </div>
      <div className="slip-line">
        <span><i>نام خریدار</i><b><bdi>{customer.name}</bdi>{customer.fatherName && <> ولد <bdi>{customer.fatherName}</bdi></>}</b></span>
        <span><i>تاریخ ادائیگی</i><b><bdi dir="ltr">{slipDate(slip.paidOn)}</bdi></b></span>
      </div>
      <div className="slip-line"><span><i>پتہ</i><b><bdi>{customer.address}</bdi></b></span></div>
      <div className="slip-line">
        <span><i>پلاٹ نمبر/دکان</i><b>{plot.type === 'shop' ? 'دکان' : 'پلاٹ'} <bdi>{plot.plotNo}</bdi> · <bdi dir="ltr">{plot.code}</bdi></b></span>
        <span><i>رقبہ</i><b><bdi>{plot.area}</bdi></b></span>
      </div>
      <div className="slip-line">
        <span><i>رقم ہندسوں میں مبلغ</i><b className="slip-amount"><bdi dir="ltr">{number(slip.amount)}/-</bdi></b></span>
        <span><i>رقم لفظوں میں مبلغ</i><b>{rupeesInUrdu(slip.amount)}</b><i>وصول پایا۔</i></span>
      </div>
      <div className="slip-terms">{settings.receiptTerms.split('\n').filter(Boolean).map((line, index) => <p key={index}>{line}</p>)}</div>
      <div className="slip-line slip-sign"><span><i>دستخط منیجر</i><b><bdi>{slip.takenBy}</bdi></b></span></div>
    </article>
  );
}
