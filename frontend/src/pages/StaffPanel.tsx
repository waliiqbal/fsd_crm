import { useState } from 'react';
import { Dialog, Empty, Field, FormError, Icon, Label, Loading, NumberField, Panel, SelectField, SubmitButton, TextField } from '../components/ui';
import { api } from '../lib/api';
import { phoneText, rupees } from '../lib/format';
import { useLoad, useSave } from '../lib/hooks';
import { BUSINESS_NAMES, useSession } from '../lib/session';
import type { Business, StaffLogin, User } from '../lib/types';

export function StaffPanel() {
  const { toast } = useSession();
  const { data: staff, error, reload } = useLoad<User[]>('/staff');
  const [editing, setEditing] = useState<User | 'new' | null>(null);
  const [login, setLogin] = useState<StaffLogin | null>(null);
  const saved = (result?: StaffLogin) => {
    setEditing(null);
    if (result) setLogin(result);
    else toast('Saved');
    void reload();
  };
  return (
    <Panel en="Staff" ur="عملہ" action={<button className="btn small primary" onClick={() => setEditing('new')}><Icon name="plus" /><Label en="Add staff" ur="نیا بندہ" /></button>}>
      {!staff ? <Loading error={error} retry={reload} /> : staff.length ? (
        <div className="rows">
          {staff.map((person) => (
            <div key={person.id}>
              <span className="grow">
                <b>{person.name}</b> {person.businesses.map((business) => <span className="chip blue" key={business}>{BUSINESS_NAMES[business][0]}</span>)}{' '}
                {!person.active && <span className="chip red">Off</span>}
                <br />
                <span className="muted">{person.username} · {phoneText(person.phone ?? '')} · {rupees(person.salary)}</span>
              </span>
              <button className="btn small" onClick={() => setEditing(person)}>Edit</button>
            </div>
          ))}
        </div>
      ) : (
        <Empty>No staff yet</Empty>
      )}
      {editing && <StaffForm person={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={saved} />}
      {login && <LoginDetails login={login} onClose={() => setLogin(null)} />}
    </Panel>
  );
}

function StaffForm({ person, onClose, onSaved }: { person: User | null; onClose: () => void; onSaved: (login?: StaffLogin) => void }) {
  const [form, setForm] = useState({
    name: person?.name ?? '',
    username: person?.username ?? '',
    phone: person?.phone ? phoneText(person.phone) : '',
    email: person?.email ?? '',
    password: '',
    role: person?.role === 'manager' ? ('manager' as const) : ('staff' as const),
    salary: String(person?.salary ?? ''),
    businesses: person?.businesses ?? (['plots'] as Business[]),
  });
  const { saving, error, save } = useSave();
  const set = <K extends keyof typeof form>(key: K) => (value: (typeof form)[K]) => setForm({ ...form, [key]: value });
  const { password, ...details } = { ...form, salary: Number(form.salary) };

  return (
    <Dialog en={person ? person.name : 'Add staff'} ur="عملہ" onClose={onClose}>
      <form
        className="stack"
        onSubmit={(event) => {
          event.preventDefault();
          void save(async () => {
            if (person) {
              await api.patch(`/staff/${person.id}`, details);
              onSaved();
            } else {
              onSaved(await api.post<StaffLogin>('/staff', { ...details, password }));
            }
          });
        }}
      >
        <div className="fields">
          <TextField en="Name" ur="نام" value={form.name} onChange={set('name')} required />
          <TextField en="Phone" ur="فون" type="tel" value={form.phone} onChange={set('phone')} placeholder="0300-1234567" required />
          <TextField en="Email" ur="ای میل" type="email" value={form.email} onChange={set('email')} hint="The login is sent here" required />
          <TextField en="Username" ur="یوزر نیم" value={form.username} onChange={set('username')} autoCapitalize="none" autoComplete="off" required />
          {!person && (
            <TextField en="Password" ur="پاس ورڈ" value={form.password} onChange={set('password')} autoComplete="off" autoCapitalize="none" hint="Leave empty and the CRM makes one" />
          )}
          <NumberField en="Salary" ur="تنخواہ" value={form.salary} onChange={set('salary')} />
          <SelectField en="Role" ur="کام" value={form.role} onChange={set('role')} options={[['staff', 'Staff'], ['manager', 'Manager']]} />
        </div>
        <ChooseBusinesses value={form.businesses} onChange={set('businesses')} />
        <FormError message={error} />
        <SubmitButton saving={saving} en={person ? 'Save' : 'Add and send login'} ur="محفوظ کریں" />
        {person && <AccountActions person={person} onSaved={onSaved} />}
      </form>
    </Dialog>
  );
}

function ChooseBusinesses({ value, onChange }: { value: Business[]; onChange: (value: Business[]) => void }) {
  const all = Object.keys(BUSINESS_NAMES) as Business[];
  const left = all.filter((business) => !value.includes(business));
  return (
    <div className="fields">
      {value.map((chosen, index) => (
        <Field key={chosen} en={index ? 'Also works for' : 'Business'} ur="کاروبار">
          <select
            value={chosen}
            onChange={(event) => onChange(value.map((old) => (old === chosen ? (event.target.value as Business) : old)).filter(Boolean))}
          >
            {[chosen, ...left].map((business) => <option key={business} value={business}>{BUSINESS_NAMES[business][0]}</option>)}
            {value.length > 1 && <option value="">Remove</option>}
          </select>
        </Field>
      ))}
      {left.length > 0 && <button type="button" className="link" onClick={() => onChange([...value, left[0]])}>+ Works for another business too</button>}
    </div>
  );
}

function AccountActions({ person, onSaved }: { person: User; onSaved: (login?: StaffLogin) => void }) {
  const { saving, error, save } = useSave();
  return (
    <>
      <div className="btns">
        {person.active && (
          <button type="button" className="btn" disabled={saving} onClick={() => save(async () => onSaved(await api.post<StaffLogin>(`/staff/${person.id}/reset-password`)))}>
            Send new password
          </button>
        )}
        <button
          type="button" className={`btn ${person.active ? 'danger' : ''}`} disabled={saving}
          onClick={() => save(async () => { await api.patch(`/staff/${person.id}`, { active: !person.active }); onSaved(); })}
        >
          {person.active ? 'Stop login' : 'Allow login again'}
        </button>
      </div>
      <FormError message={error} />
    </>
  );
}

const NOT_SENT = {
  not_configured: 'Email is not set up yet, so nothing was sent.',
  no_address: 'This person has no email address, so nothing was sent.',
  failed: 'The email could not be sent.',
};

function LoginDetails({ login: { user, password, email }, onClose }: { login: StaffLogin; onClose: () => void }) {
  return (
    <Dialog en="Login details" ur="لاگ اِن کی تفصیل" onClose={onClose}>
      {email.sent ? (
        <p className="notice good">Sent to {user.email}</p>
      ) : (
        <p className="notice">{NOT_SENT[email.reason]} Give these details to {user.name} yourself.</p>
      )}
      <dl className="details">
        <div><dt>Username</dt><dd>{user.username}</dd></div>
        <div><dt>Phone</dt><dd>{phoneText(user.phone ?? '')}</dd></div>
        <div><dt>Password</dt><dd>{password}</dd></div>
      </dl>
      <p className="muted">The password is shown only now.</p>
      <button className="btn primary" onClick={onClose}>Done</button>
    </Dialog>
  );
}
