import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api';

export function useLoad<T>(path: string) {
  const [state, setState] = useState<{ data?: T; error?: string }>({});
  const latest = useRef(0);

  const reload = useCallback(async () => {
    const request = ++latest.current;
    try {
      const data = await api.get<T>(path);
      if (request === latest.current) setState({ data });
    } catch (error) {
      if (request === latest.current) setState((old) => ({ ...old, error: (error as Error).message }));
    }
  }, [path]);

  useEffect(() => {
    void reload();
    return () => {
      latest.current += 1;
    };
  }, [reload]);

  return { ...state, reload };
}

/** Runs a save once at a time and keeps its error message. */
export function useSave() {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const busy = useRef(false);

  const save = async (work: () => Promise<void>) => {
    if (busy.current) return;
    busy.current = true;
    setSaving(true);
    setError('');
    try {
      await work();
    } catch (failure) {
      setError((failure as Error).message);
    } finally {
      busy.current = false;
      setSaving(false);
    }
  };
  return { saving, error, setError, save };
}

export function useDelayed<T>(value: T, ms = 300): T {
  const [delayed, setDelayed] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDelayed(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return delayed;
}
