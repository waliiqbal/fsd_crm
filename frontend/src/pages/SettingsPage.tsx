import { useState } from 'react';
import { Field, FormError, Label, PageHead, Panel, SubmitButton, TextField } from '../components/ui';
import { api } from '../lib/api';
import { useSave } from '../lib/hooks';
import { useSession } from '../lib/session';
import type { Settings } from '../lib/types';
import { StaffPanel } from './StaffPanel';

export function SettingsPage() {
  const { isOwner } = useSession();
  return (
    <div className="stack">
      <PageHead en={isOwner ? 'Settings' : 'My account'} ur={isOwner ? 'ترتیبات' : 'میرا اکاؤنٹ'} />
      {isOwner && <StaffPanel />}
      {isOwner && <BusinessSettings />}
      <Account />
    </div>
  );
}

function BusinessSettings() {
  const { settings, setSettings, toast } = useSession();
  const [form, setForm] = useState(settings);
  const { saving, error, save } = useSave();
  const set = (key: keyof Settings) => (value: string) => setForm({ ...form, [key]: value });
  return (
    <Panel en="Business and receipt" ur="کاروبار اور رسید">
      <form className="stack" onSubmit={(event) => { event.preventDefault(); void save(async () => { setSettings(await api.put<Settings>('/settings', form)); toast('Settings saved'); }); }}>
        <div className="fields">
          <TextField en="Business name" ur="کاروبار کا نام" value={form.businessName} onChange={set('businessName')} required />
          <TextField en="Name in Urdu, on the slip" ur="اردو نام" dir="rtl" value={form.businessNameUrdu} onChange={set('businessNameUrdu')} />
          <TextField en="Phone" ur="فون" value={form.phone} onChange={set('phone')} />
          <TextField en="Address" ur="پتہ" dir="auto" value={form.address} onChange={set('address')} />
        </div>
        <Field en="Receipt terms" ur="رسید کی شرائط" hint="Printed at the bottom of every slip, one term per line">
          <textarea dir="rtl" rows={6} value={form.receiptTerms} onChange={(event) => set('receiptTerms')(event.target.value)} />
        </Field>
        <FormError message={error} />
        <SubmitButton saving={saving} en="Save" ur="محفوظ کریں" />
      </form>
    </Panel>
  );
}

function Account() {
  const { user, toast, logout } = useSession();
  const [currentPassword, setCurrent] = useState('');
  const [newPassword, setNew] = useState('');
  const { saving, error, save } = useSave();
  return (
    <Panel en={user.name} ur="میرا پاس ورڈ" action={<button className="btn small" onClick={() => logout().catch((failure: Error) => toast(failure.message))}><Label en="Log out" ur="باہر نکلیں" /></button>}>
      <form
        className="stack"
        onSubmit={(event) => {
          event.preventDefault();
          void save(async () => {
            await api.post('/auth/change-password', { currentPassword, newPassword });
            setCurrent('');
            setNew('');
            toast('Password changed');
          });
        }}
      >
        <input type="text" name="username" autoComplete="username" value={user.username} readOnly hidden />
        <div className="fields">
          <TextField en="Current password" ur="پرانا پاس ورڈ" type="password" autoComplete="current-password" value={currentPassword} onChange={setCurrent} required />
          <TextField en="New password" ur="نیا پاس ورڈ" type="password" autoComplete="new-password" minLength={8} value={newPassword} onChange={setNew} required />
        </div>
        <FormError message={error} />
        <button className="btn" disabled={saving}>Change password</button>
      </form>
    </Panel>
  );
}
