import { Component, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useLanguage } from '../lib/language.jsx';

export function Loading() {
  const { t } = useLanguage();
  return <div className="loading" role="status"><i /><i /><i /><i /><span className="sr">{t('loading')}</span></div>;
}
export function ErrorBox({ error, retry }) {
  const { t } = useLanguage();
  return <div className="notice bad" role="alert"><p>{error.message}</p>{retry && <button className="btn ghost small" onClick={retry}>{t('retry')}</button>}</div>;
}
export function View({ q, children }) {
  if (q.error) return <ErrorBox error={q.error} retry={q.reload} />;
  return q.data ? children(q.data) : <Loading />;
}
export function useTitle(title) {
  const { t } = useLanguage(), app = t('appName');
  useEffect(() => { document.title = `${title} | ${app}`; }, [title, app]);
}
export function Bar({ value, label }) {
  const { t } = useLanguage();
  return <div className="bar" role="img" aria-label={t('percent', { label, v: value })}><span style={{ width: `${value}%` }} /></div>;
}
export const Empty = ({ title, children }) => <div className="empty"><h3>{title}</h3>{children}</div>;

// Creates a paper on the server, then opens it. Used by every "start" button.
export function StartButton({ body, children, className = 'btn', disabled }) {
  const go = useNavigate(), { t } = useLanguage();
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  const start = async () => {
    setBusy(true); setError('');
    try { go(`/quiz/${(await api('/attempts', { method: 'POST', body })).id}`); }
    catch (e) { setError(e.message); setBusy(false); }
  };
  return <><button className={className} onClick={start} disabled={busy || disabled}>{busy ? t('opening') : children}</button>{error && <p className="field-error" role="alert">{error}</p>}</>;
}

export function Dialog({ title, children, onClose }) {
  const [el, setEl] = useState(null);
  useEffect(() => { if (el && !el.open) el.showModal(); }, [el]);
  return <dialog ref={setEl} onCancel={(e) => { e.preventDefault(); onClose(); }} aria-label={title}><h2>{title}</h2>{children}</dialog>;
}

// Catches an unexpected error while drawing a page, so the visitor never faces a blank screen.
class Boundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    const { t } = this.props;
    if (!this.state.failed) return this.props.children;
    return <main className="solo"><Empty title={t('crashTitle')}><p>{t('crashText')}</p><button className="btn" onClick={() => window.location.reload()}>{t('reload')}</button></Empty></main>;
  }
}
export function CrashScreen({ children }) { const { t } = useLanguage(); return <Boundary t={t}>{children}</Boundary>; }
