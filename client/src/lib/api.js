import { useCallback, useEffect, useState } from 'react';
import { strings } from '../locales.js';

// The server answers in the language the page is shown in.
const lang = () => (document.documentElement.lang === 'en' ? 'en' : 'bn');
const say = (key) => strings[key][lang() === 'en' ? 1 : 0];

export async function api(path, { method = 'GET', body } = {}) {
  let res;
  try {
    res = await fetch(`/api${path}`, { method, headers: { 'Accept-Language': lang(), ...(body && { 'Content-Type': 'application/json' }) }, body: body && JSON.stringify(body) });
  } catch { throw Object.assign(new Error(say('offline')), { status: 0 }); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && !path.startsWith('/auth/')) window.dispatchEvent(new Event('signed-out'));
    throw Object.assign(new Error(data.error || say('unknownError')), { status: res.status });
  }
  return data;
}

export function useApi(path) {
  const [state, set] = useState({ path, data: null, error: null });
  const [n, setN] = useState(0);
  useEffect(() => {
    let live = true;
    api(path).then((data) => live && set({ path, data, error: null }), (error) => live && set({ path, data: null, error }));
    return () => { live = false; };
  }, [path, n]);
  const reload = useCallback(() => setN((x) => x + 1), []);
  const current = state.path === path ? state : { data: null, error: null };
  return { data: current.data, error: current.error, reload, setData: (data) => set({ path, data, error: null }) };
}
