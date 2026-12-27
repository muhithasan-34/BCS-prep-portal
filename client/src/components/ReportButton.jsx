import { useState } from 'react';
import { api } from '../lib/api.js';
import { useLanguage } from '../lib/language.jsx';
import { Dialog } from './ui.jsx';

export const REASONS = { answer: 'reportAnswer', text: 'reportText', outdated: 'reportOutdated', other: 'reportOther' };

export default function ReportButton({ id }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false), [sent, setSent] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const send = async (e) => {
    e.preventDefault(); setBusy(true); setError('');
    try { await api(`/questions/${id}/report`, { method: 'POST', body: Object.fromEntries(new FormData(e.currentTarget)) }); setSent(true); setOpen(false); }
    catch (err) { setError(err.message); }
    setBusy(false);
  };
  if (sent) return <span className="fine" role="status">{t('reportThanks')}</span>;
  return <>
    <button className="link quiet" onClick={() => setOpen(true)}>{t('report')}</button>
    {open && <Dialog title={t('reportTitle')} onClose={() => setOpen(false)}>
      <form className="editor" onSubmit={send}>
        <div>{Object.entries(REASONS).map(([k, label], i) => <label className="option" key={k}><input type="radio" name="reason" value={k} defaultChecked={i === 0} /><span className="bubble" /><span>{t(label)}</span></label>)}</div>
        <label>{t('reportNote')}<textarea name="note" rows={3} maxLength={500} /></label>
        {error && <p className="field-error" role="alert">{error}</p>}
        <div className="actions"><button className="btn" disabled={busy}>{t('reportSend')}</button><button type="button" className="btn ghost" onClick={() => setOpen(false)}>{t('cancel')}</button></div>
      </form></Dialog>}
  </>;
}
