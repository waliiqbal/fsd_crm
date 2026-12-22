import { createContext, useContext } from 'react';
import type { Business, Settings, User } from './types';

export interface Session {
  user: User;
  isOwner: boolean;
  settings: Settings;
  setSettings: (settings: Settings) => void;
  businesses: Business[];
  business: Business;
  setBusiness: (business: Business) => void;
  toast: (message: string) => void;
  logout: () => Promise<void>;
}

export const SessionContext = createContext<Session | null>(null);

export function useSession(): Session {
  const session = useContext(SessionContext);
  if (!session) throw new Error('useSession must be used after login');
  return session;
}

export const BUSINESS_NAMES: Record<Business, [english: string, urdu: string]> = {
  plots: ['Plots', 'پلاٹ'],
  rent: ['Rent', 'کرایہ'],
  farm: ['Farm House', 'فارم ہاؤس'],
};
