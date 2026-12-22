import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { Icon, type IconName } from '../components/ui';
import { api } from '../lib/api';
import { BUSINESS_NAMES, useSession } from '../lib/session';
import type { Business, Payment } from '../lib/types';

/** How many payments wait for the owner, checked again on every page change. */
function useWaiting(enabled: boolean): number {
  const [count, setCount] = useState(0);
  const { key } = useLocation();
  useEffect(() => {
    if (!enabled) return setCount(0);
    let current = true;
    const refresh = () => {
      api.get<Payment[]>('/plots/payments/pending').then(
        (payments) => current && setCount(payments.length),
        () => {},
      );
    };
    refresh();
    window.addEventListener('payments-changed', refresh);
    return () => {
      current = false;
      window.removeEventListener('payments-changed', refresh);
    };
  }, [enabled, key]);
  return count;
}

export function Layout() {
  const { settings, business, businesses, setBusiness, isOwner } = useSession();
  const navigate = useNavigate();
  const waiting = useWaiting(isOwner && business === 'plots');
  const tabs: [path: string, icon: IconName, label: string][] =
    business === 'plots'
      ? [
          ['/', 'chart', 'Dashboard'],
          ['/plots', 'plot', 'Plots'],
          ['/customers', 'people', 'Customers'],
          ['/slips', isOwner ? 'shield' : 'slip', isOwner ? 'Approve' : 'Slips'],
        ]
      : [['/', 'chart', 'Home']];

  return (
    <>
      <header className="top">
        <div className="top-in">
          <div className="top-row">
            <Link to="/" className="brand">
              <Icon name="plot" />
              <span>{settings.businessName}<span className="ur" lang="ur">{settings.businessNameUrdu}</span></span>
            </Link>
            <div className="top-tools">
              {businesses.length > 1 ? (
                <select
                  aria-label="Business" value={business}
                  onChange={(event) => { setBusiness(event.target.value as Business); void navigate('/'); }}
                >
                  {businesses.map((key) => <option key={key} value={key}>{BUSINESS_NAMES[key][0]}</option>)}
                </select>
              ) : (
                <span className="top-chip">{BUSINESS_NAMES[business][0]}</span>
              )}
              <NavLink to="/settings" className="gear" aria-label={isOwner ? 'Settings and staff' : 'My account'}><Icon name="gear" /></NavLink>
            </div>
          </div>
          <nav className="tabs">
            {tabs.map(([path, icon, label]) => (
              <NavLink key={path} to={path} end={path === '/'}>
                <Icon name={icon} />
                {label}
                {path === '/slips' && waiting > 0 && <span className="badge" aria-label={`${waiting} waiting`}>{waiting}</span>}
              </NavLink>
            ))}
          </nav>
        </div>
      </header>
      <main><Outlet /></main>
    </>
  );
}
