import { useSession } from '../lib/session';
import type { FileRef, PaymentMethod } from '../lib/types';
import { UploadButton } from './files';
import { SelectField, TextField } from './ui';

export interface PaymentDetails {
  method: PaymentMethod;
  tid: string;
  screenshot: FileRef | null;
}

export const NO_PAYMENT: PaymentDetails = { method: 'tid', tid: '', screenshot: null };

export const paymentBody = ({ method, tid, screenshot }: PaymentDetails) => ({
  method,
  ...(method === 'tid' && { tid, screenshotId: screenshot?.id }),
});

export function PaymentFields({ value, onChange, transferOnly }: {
  value: PaymentDetails;
  onChange: (value: PaymentDetails) => void;
  /** Leaves out the choice of "cash to owner". */
  transferOnly?: boolean;
}) {
  const { isOwner } = useSession();
  return (
    <>
      <div className="fields">
        {isOwner && !transferOnly && (
          <SelectField
            en="Payment" ur="ادائیگی" value={value.method}
            options={[['tid', 'Transfer to account'], ['cash', 'Cash to owner']]}
            hint={value.method === 'cash' ? 'Approved at once' : undefined}
            onChange={(method) => onChange({ ...value, method })}
          />
        )}
        {value.method === 'tid' && (
          <TextField
            en="Transaction ID (TID)" ur="ٹرانزیکشن نمبر" value={value.tid} autoComplete="off" autoCapitalize="characters"
            hint="Can be added later, before approval" onChange={(tid) => onChange({ ...value, tid })}
          />
        )}
      </div>
      {value.method === 'tid' && (
        <div className="btns">
          <UploadButton
            business="plots" en={value.screenshot ? 'Change screenshot' : 'Add screenshot (optional)'} ur="اسکرین شاٹ"
            onUploaded={([screenshot]) => onChange({ ...value, screenshot })}
          />
          {value.screenshot && <span className="muted">{value.screenshot.name}</span>}
        </div>
      )}
    </>
  );
}
