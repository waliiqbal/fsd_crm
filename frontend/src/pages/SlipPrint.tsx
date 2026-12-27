import { useRef } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { PaperButtons } from '../components/Paper';
import { PaperSlip } from '../components/PaperSlip';
import { Icon, Label, Loading } from '../components/ui';
import { useLoad } from '../lib/hooks';
import { useSession } from '../lib/session';
import type { PrintedSlip } from '../lib/types';

export function SlipPrint({ source }: { source: 'slips' | 'payments' }) {
  const { id } = useParams();
  const { settings } = useSession();
  const navigate = useNavigate();
  const { state } = useLocation() as { state: { saleId?: string } | null };
  const sheets = useRef<HTMLDivElement>(null);
  const { data: slips, error, reload } = useLoad<PrintedSlip[]>(`/plots/${source}/${id}/print`);
  if (!slips) return <Loading error={error} retry={reload} />;
  const numbers = slips.length > 1 ? `${slips[0].slipNo}-${slips[slips.length - 1].slipNo}` : slips[0].slipNo;
  return (
    <div className="stack">
      <div className="btns no-print">
        {state?.saleId ? (
          <Link className="btn" to={`/sales/${state.saleId}`} replace><Icon name="back" /><Label en="Plot page" ur="پلاٹ" /></Link>
        ) : (
          <button className="btn" onClick={() => navigate(-1)}><Icon name="back" /><Label en="Back" ur="واپس" /></button>
        )}
        <PaperButtons sheets={sheets} fileName={`slip-${numbers}.pdf`} printLabel={slips.length > 1 ? `Print ${slips.length} slips` : 'Print slip'} />
      </div>
      <div className="papers" ref={sheets}>{slips.map((slip) => <PaperSlip key={slip.id} slip={slip} settings={settings} />)}</div>
    </div>
  );
}
