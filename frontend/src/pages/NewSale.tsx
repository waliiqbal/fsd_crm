import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { CustomerFields, NEW_CUSTOMER } from '../components/CustomerFields';
import { UploadButton } from '../components/files';
import { NO_PAYMENT, PaymentFields, paymentBody } from '../components/PaymentFields';
import { newSaleForm, saleBody, SaleFields, type SaleForm } from '../components/SaleFields';
import { Empty, FormError, PageHead, Panel, SearchBox, Segments, SubmitButton } from '../components/ui';
import { api, query } from '../lib/api';
import { phoneText } from '../lib/format';
import { useDelayed, useLoad, useSave } from '../lib/hooks';
import { useSession } from '../lib/session';
import type { CustomerRow, FileRef, Page } from '../lib/types';

export function NewSale() {
  const { toast } = useSession();
  const navigate = useNavigate();
  const { state } = useLocation() as { state: Partial<SaleForm> | null };
  const [form, setForm] = useState<SaleForm>(() => ({ ...newSaleForm(), ...state }));
  const [who, setWho] = useState<'new' | 'existing'>('new');
  const [customer, setCustomer] = useState(NEW_CUSTOMER);
  const [chosen, setChosen] = useState<CustomerRow | null>(null);
  const [documents, setDocuments] = useState<FileRef[]>([]);
  const [payment, setPayment] = useState(NO_PAYMENT);
  const { saving, error, setError, save } = useSave();
  const hasAdvance = Number(form.advance) > 0;

  const submit = () => {
    if (who === 'existing' && !chosen) return setError('Choose the customer from the list');
    void save(async () => {
      const result = await api.post<{ saleId: string; advancePaymentId: string | null }>('/plots/sales', {
        ...saleBody(form),
        documentIds: documents.map((file) => file.id),
        advancePayment: hasAdvance ? paymentBody(payment) : { method: 'tid' },
        ...(who === 'new' ? { customer } : { customerId: chosen!.id }),
      });
      toast('Sale saved');
      await navigate(result.advancePaymentId ? `/payments/${result.advancePaymentId}/print` : `/sales/${result.saleId}`, {
        replace: true, state: { saleId: result.saleId },
      });
    });
  };

  return (
    <form className="stack" onSubmit={(event) => { event.preventDefault(); submit(); }}>
      <PageHead en="Sell a plot" ur="پلاٹ بیچیں" />
      <SaleFields form={form} onChange={setForm} />
      <Panel en="Customer" ur="خریدار">
        <div className="stack">
          <Segments value={who} onChange={setWho} options={[{ value: 'new', label: 'New customer' }, { value: 'existing', label: 'Already a customer' }]} />
          {who === 'new' ? <CustomerFields form={customer} onChange={setCustomer} /> : <ChooseCustomer chosen={chosen} onChoose={setChosen} />}
        </div>
      </Panel>
      {hasAdvance && (
        <Panel en="Advance payment" ur="بیعانے کی ادائیگی">
          <div className="stack"><PaymentFields value={payment} onChange={setPayment} /></div>
        </Panel>
      )}
      <Panel en="Plot documents (optional)" ur="پلاٹ کے کاغذات">
        <div className="stack">
          <UploadButton business="plots" multiple en="Choose photos or PDF" ur="فائلیں چنیں" onUploaded={(files) => setDocuments((old) => [...old, ...files])} />
          {documents.map((file) => (
            <div className="between" key={file.id}>
              <span>{file.name}</span>
              <button type="button" className="link red" onClick={() => setDocuments((old) => old.filter((other) => other !== file))}>Remove</button>
            </div>
          ))}
        </div>
      </Panel>
      <FormError message={error} />
      <SubmitButton saving={saving} en="Save sale" ur="محفوظ کریں" />
    </form>
  );
}

function ChooseCustomer({ chosen, onChoose }: { chosen: CustomerRow | null; onChoose: (customer: CustomerRow | null) => void }) {
  const [text, setText] = useState('');
  const { data } = useLoad<Page<CustomerRow>>(`/plots/customers${query({ q: useDelayed(text) })}`);
  if (chosen) {
    return (
      <div className="between">
        <span><b><bdi>{chosen.name}</bdi></b> <span className="muted">{phoneText(chosen.phone)} · {chosen.plots.join(', ')}</span></span>
        <button type="button" className="link" onClick={() => onChoose(null)}>Change</button>
      </div>
    );
  }
  return (
    <>
      <SearchBox value={text} onChange={setText} placeholder="Name, phone, CNIC or plot code" />
      {data?.items.length === 0 && <Empty>Nothing found</Empty>}
      <div className="rows">
        {data?.items.slice(0, 6).map((customer) => (
          <div key={customer.id}>
            <span className="grow"><b>{customer.name}</b><br /><span className="muted">{phoneText(customer.phone)} · {customer.plots.join(', ')}</span></span>
            <button type="button" className="btn small" onClick={() => onChoose(customer)}>Choose</button>
          </div>
        ))}
      </div>
    </>
  );
}
