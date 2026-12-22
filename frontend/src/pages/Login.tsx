import { useState } from 'react';
import { FormError, Label, SubmitButton, TextField } from '../components/ui';
import { api } from '../lib/api';
import { useSave } from '../lib/hooks';

export function Login({ onLogin }: { onLogin: () => Promise<void> }) {
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const { saving, error, save } = useSave();

  return (
    <div className="login">
      <form
        className="stack"
        onSubmit={(event) => {
          event.preventDefault();
          void save(async () => {
            await api.post('/auth/login', { login, password });
            await onLogin();
          });
        }}
      >
        <h1 className="stacked"><Label en="Yasir Town CRM" ur="لاگ اِن کریں" /></h1>
        <TextField en="Phone or username" ur="فون یا یوزر نیم" value={login} onChange={setLogin} autoComplete="username" autoCapitalize="none" required />
        <TextField en="Password" ur="پاس ورڈ" type={visible ? 'text' : 'password'} value={password} onChange={setPassword} autoComplete="current-password" required />
        <button type="button" className="link" onClick={() => setVisible(!visible)}>{visible ? 'Hide password' : 'Show password'}</button>
        <FormError message={error} />
        <SubmitButton saving={saving} en="Log in" ur="داخل ہوں" />
      </form>
    </div>
  );
}
