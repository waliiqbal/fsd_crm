import { Link } from 'react-router';
import { dateName, monthName, rupees } from '../lib/format';
import type { Slip } from '../lib/types';
import { Empty, Icon, StatusChip } from './ui';

export const slipTitle = (slip: { kind: string; month: string | null }) => (slip.month ? monthName(slip.month) : 'Advance');

export const SlipRows = ({ slips, showCustomer }: { slips: Slip[]; showCustomer?: boolean }) =>
  slips.length ? (
    <div className="rows">
      {slips.map((slip) => (
        <div key={slip.id}>
          <div className="grow">
            {showCustomer && (
              <div className="name-lg"><Link to={`/customers/${slip.customer.id}`}>{slip.customer.name}</Link> · {slip.plot.code}</div>
            )}
            <div><b>{slipTitle(slip)}</b> <StatusChip status={slip.status} /></div>
            <div className="muted">
              Slip {slip.slipNo}{!showCustomer && ` · ${slip.plot.code}`} · {dateName(slip.paidOn)} · by {slip.takenBy}
            </div>
            {slip.rejectReason && <div className="red">{slip.rejectReason}</div>}
          </div>
          <b className="num">{rupees(slip.amount)}</b>
          {slip.status !== 'rejected' && (
            <Link className="icon-btn" to={`/slips/${slip.id}/print`} aria-label={`Print slip ${slip.slipNo}`}><Icon name="print" /></Link>
          )}
        </div>
      ))}
    </div>
  ) : (
    <Empty>No slips yet</Empty>
  );
