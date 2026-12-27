import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router';
import { Loading } from './components/ui';
import { ApiError, api, setLoggedOutHandler } from './lib/api';
import { SessionContext, type Session } from './lib/session';
import type { Business, Settings, User } from './lib/types';
import { ComingSoon } from './pages/ComingSoon';
import { CustomerPage } from './pages/CustomerPage';
import { Customers } from './pages/Customers';
import { Dashboard } from './pages/Dashboard';
import { KhataPage } from './pages/KhataPage';
import { Layout } from './pages/Layout';
import { Login } from './pages/Login';
import { NewSale } from './pages/NewSale';
import { Plots } from './pages/Plots';
import { SalePage } from './pages/SalePage';
import { SettingsPage } from './pages/SettingsPage';
import { SlipPrint } from './pages/SlipPrint';
import { Slips } from './pages/Slips';

const ALL: Business[] = ['plots', 'rent', 'farm'];
const CHOICE_KEY = 'crm-business';

export function App() {
  const [user, setUser] = useState<User | null>();
  const [settings, setSettings] = useState<Settings>();
  const [error, setError] = useState('');
  const [choice, setChoice] = useState(() => localStorage.getItem(CHOICE_KEY));
  const [message, setMessage] = useState('');
  const timer = useRef(0);

  const start = useCallback(async () => {
    setError('');
    try {
      const me = await api.get<User>('/auth/me');
      setSettings(await api.get<Settings>('/settings'));
      setUser(me);
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 401) setUser(null);
      else setError((failure as Error).message);
    }
  }, []);

  useEffect(() => {
    setLoggedOutHandler(() => setUser(null));
    void start();
  }, [start]);

  const session = useMemo<Session | null>(() => {
    if (!user || !settings) return null;
    const isOwner = user.role === 'admin';
    const businesses = isOwner ? ALL : ALL.filter((business) => user.businesses.includes(business));
    return {
      user,
      isOwner,
      settings,
      setSettings,
      businesses,
      business: businesses.find((business) => business === choice) ?? businesses[0],
      setBusiness: (business) => {
        localStorage.setItem(CHOICE_KEY, business);
        setChoice(business);
      },
      toast: (text) => {
        setMessage(text);
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => setMessage(''), 3500);
      },
      logout: async () => {
        await api.post('/auth/logout');
        setUser(null);
      },
    };
  }, [user, settings, choice]);

  if (user === null) return <Login onLogin={start} />;
  if (!session) return <main><Loading error={error} retry={start} /></main>;

  return (
    <SessionContext value={session}>
      <Routes>
        <Route element={<Layout />}>
          {session.business === 'plots' ? (
            <>
              <Route index element={<Dashboard />} />
              <Route path="plots" element={<Plots />} />
              <Route path="plots/sell" element={<NewSale />} />
              <Route path="sales/:id" element={<SalePage />} />
              <Route path="sales/:id/khata" element={<KhataPage />} />
              <Route path="customers" element={<Customers />} />
              <Route path="customers/:id" element={<CustomerPage />} />
              <Route path="slips" element={<Slips />} />
              <Route path="slips/:id/print" element={<SlipPrint source="slips" />} />
              <Route path="payments/:id/print" element={<SlipPrint source="payments" />} />
            </>
          ) : (
            <Route index element={<ComingSoon />} />
          )}
          <Route path="settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
      {message && <div className="toast" role="status">{message}</div>}
    </SessionContext>
  );
}
