import { number, slipDate } from '../lib/format';
import type { PrintedSlip, Settings } from '../lib/types';
import { monthInUrdu, rupeesInUrdu } from '../lib/urdu';
import { Paper } from './Paper';

/** The letter printed in the box on every receipt of the plots book. */
const SERIES = 'C';

const Logo = () => (
  <svg className="slip-logo" viewBox="0 -10 150 144" aria-hidden="true">
    <path d="M4 32Q75-46 146 32L139 54Q75 2 11 54Z M4 92Q75 170 146 92L139 70Q75 122 11 70Z" fill="#d3232c" stroke="#fff" strokeWidth="1.5" />
    <ellipse cx="75" cy="62" rx="63" ry="46" fill="#1d4d9f" stroke="#fff" strokeWidth="3" />
    <path id="slip-logo-arc" d="M18 31Q75-11 132 31" fill="none" />
    <text fill="#ffe26b" fontSize="13" fontWeight="800" letterSpacing="1"><textPath href="#slip-logo-arc" startOffset="50%" textAnchor="middle">AL-MADINA</textPath></text>
    <text x="75" y="60" textAnchor="middle" fill="#fff" fontSize="36" fontWeight="800" fontFamily="Georgia, serif">A</text>
    <text x="75" y="93" textAnchor="middle" fill="#fff" fontSize="36" fontWeight="800" fontFamily="Georgia, serif">T.D</text>
  </svg>
);

export function PaperSlip({ slip, settings }: { slip: PrintedSlip; settings: Settings }) {
  const { plot, customer } = slip;
  const terms = settings.receiptTerms.split('\n').filter((line) => line.trim());
  const noteStart = terms.findIndex((line) => line.startsWith('نوٹ'));
  const rules = noteStart < 0 ? terms : terms.slice(0, noteStart);
  const note = noteStart < 0 ? [] : terms.slice(noteStart).map((line) => line.replace(/^نوٹ\s*[:：]?\s*/, ''));

  return (
    <Paper className="slip">
      <header className="slip-head">
        <div className="slip-heading">
          <div className="slip-name">{settings.receiptTitle || settings.businessNameUrdu} <span>{settings.receiptTitleEnd}</span></div>
          <div className="slip-phase">{settings.businessNameUrdu} فیز {plot.phase}</div>
        </div>
        <div className="slip-company">
          <Logo />
          <b>{settings.companyName}</b>
          <span>{settings.companyTagline}</span>
        </div>
        {(settings.address || settings.phone) && (
          <div className="slip-address"><bdi>{settings.address}</bdi> {settings.phone && <>فون: <b dir="ltr">{settings.phone}</b></>}</div>
        )}
      </header>
      <div className="slip-line">
        <span className="slip-short"><i>رسید نمبر</i><b className="slip-no"><bdi dir="ltr">{slip.slipNo}</bdi></b><em>{SERIES}</em></span>
        <span><i>قسط ماہ</i><b>{slip.month ? monthInUrdu(slip.month) : 'بیعانہ'}</b></span>
      </div>
      <div className="slip-line">
        <span className="slip-long"><i>نام خریدار</i><b><bdi>{customer.name}</bdi>{customer.fatherName && <> ولد <bdi>{customer.fatherName}</bdi></>}</b></span>
        <span><i>تاریخ ادائیگی</i><b><bdi dir="ltr">{slipDate(slip.paidOn)}</bdi></b></span>
      </div>
      <div className="slip-line"><span><i>پتہ</i><b><bdi>{customer.address}</bdi></b></span></div>
      <div className="slip-line">
        <span><i>پلاٹ نمبر/دوکان</i><b>{plot.type === 'shop' ? 'دوکان' : 'پلاٹ'} <bdi>{plot.plotNo}</bdi> · <bdi dir="ltr">{plot.code}</bdi></b></span>
        <span><i>رقبہ</i><b><bdi>{plot.area}</bdi></b></span>
      </div>
      <div className="slip-line">
        <span className="slip-short"><i>رقم ہندسوں میں مبلغ</i><b className="slip-amount"><bdi dir="ltr">{number(slip.amount)}/-</bdi></b></span>
        <span><i>رقم لفظوں میں مبلغ</i><b>{rupeesInUrdu(slip.amount)}</b><i>وصول پا لیے۔</i></span>
      </div>
      <div className="slip-terms">{rules.map((line, index) => <p key={index}>{line}</p>)}</div>
      <footer className="slip-foot">
        {note.length > 0 && <div className="slip-note"><em>نوٹ</em><div>{note.map((line, index) => <p key={index}>{line}</p>)}</div></div>}
        <div className="slip-line slip-sign"><span><i>دستخط منیجر</i><b><bdi>{slip.takenBy}</bdi></b></span></div>
      </footer>
    </Paper>
  );
}
