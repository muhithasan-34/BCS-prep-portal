import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, useApi } from '../lib/api.js';
import { useLanguage } from '../lib/language.jsx';
import { QuestionTags } from '../components/PracticeQuestion.jsx';
import Options from '../components/Options.jsx';
import { Dialog, View, useTitle } from '../components/ui.jsx';
import Result from './Result.jsx';

// Ticks on its own, so a 200-question paper is not redrawn every second.
function Timer({ ends, onEnd }) {
  const { t, clock } = useLanguage();
  const [left, setLeft] = useState(() => (ends - performance.now()) / 1000);
  useEffect(() => {
    const tick = () => { const s = (ends - performance.now()) / 1000; setLeft(s); if (s <= 0) onEnd(); };
    tick(); const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [ends, onEnd]);
  return <span className={`timer${left < 60 ? ' low' : ''}`} role="timer" aria-label={t('timeLeft')}>{clock(left)}</span>;
}

const Item = memo(function Item({ it, i, selected, onSet }) {
  const { t, n } = useLanguage();
  return (
    <article className="question" id={`q${i + 1}`}><header><span className="qno">{n(i + 1)}</span><h3>{it.text}</h3></header>
      <div className="q-body"><QuestionTags q={it} />
        <Options name={it.id} options={it.options} selected={selected} onSelect={(v) => onSet(it.id, v)} />
        {selected !== null && <button className="link" onClick={() => onSet(it.id, null)}>{t('clearAnswer')}</button>}</div></article>
  );
});

function Paper({ attempt, onDone }) {
  const { t, n, pick } = useLanguage();
  const [answers, setAnswers] = useState(() => Object.fromEntries(attempt.items.map((i) => [i.id, i.selected])));
  const [confirm, setConfirm] = useState(false), [state, setState] = useState('saved'), [error, setError] = useState('');
  const latest = useRef(answers), pending = useRef({}), timer = useRef(), sending = useRef(false);
  // Measured from the server's clock, so a wrong device clock cannot lengthen or shorten the paper.
  const [ends] = useState(() => performance.now() + (new Date(attempt.expiresAt) - new Date(attempt.now)));

  const submit = useCallback(async () => {
    if (sending.current) return;
    sending.current = true; clearTimeout(timer.current); setError(''); setState('sending');
    try { onDone((await api(`/attempts/${attempt.id}/submit`, { method: 'POST', body: { answers: latest.current } })).attempt); }
    catch (e) { sending.current = false; setState('failed'); setConfirm(false); setError(e.message); }
  }, [attempt.id, onDone]);

  const save = useCallback(async () => {
    const batch = pending.current; pending.current = {};
    if (!Object.keys(batch).length || sending.current) return;
    setState('saving');
    try { await api(`/attempts/${attempt.id}/answers`, { method: 'PUT', body: { answers: batch } }); setState((s) => (s === 'saving' ? 'saved' : s)); }
    catch (e) {
      if (e.status === 409) return submit();
      pending.current = { ...batch, ...pending.current }; setState('failed'); timer.current = setTimeout(save, 4000);
    }
  }, [attempt.id, submit]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const set = useCallback((id, v) => {
    latest.current = { ...latest.current, [id]: v }; pending.current[id] = v; setAnswers(latest.current);
    clearTimeout(timer.current); timer.current = setTimeout(save, 400);
  }, [save]);
  const filled = Object.values(answers).filter((v) => v !== null).length, total = attempt.items.length;
  const status = state === 'failed' ? t('saveFailed') : state === 'saving' ? t('saving') : t('answered', { a: filled, b: total });
  return (
    <div className="exam">
      <header className="exam-bar"><div><h1>{pick(attempt, 'title')}</h1><small role="status">{status}</small></div>
        <Timer ends={ends} onEnd={submit} />
        <button className="btn" onClick={() => setConfirm(true)}>{t('submit')}</button></header>
      {error && <div className="notice bad" role="alert"><p>{error}</p><button className="btn small" onClick={submit}>{t('retry')}</button></div>}
      <div className="exam-body">
        <div>{attempt.items.map((it, i) => <Item key={it.id} it={it} i={i} selected={answers[it.id]} onSet={set} />)}
          <button className="btn wide" onClick={() => setConfirm(true)}>{t('submitSheet')}</button></div>
        <aside className="palette"><h2>{t('answerSheet')}</h2><div>{attempt.items.map((it, i) => <a key={it.id} href={`#q${i + 1}`} className={answers[it.id] !== null ? 'on' : ''} aria-label={t(answers[it.id] !== null ? 'sheetItemOn' : 'sheetItemOff', { n: i + 1 })}>{n(i + 1)}</a>)}</div>
          <p className="fine">{attempt.negativeMark ? t('negativeOn', { x: attempt.negativeMark }) : t('negativeOff')}</p></aside>
      </div>
      {confirm && <Dialog title={t('confirmSubmit')} onClose={() => setConfirm(false)}>
        <p>{filled < total ? t('leftCount', { n: total - filled }) : t('allAnswered')} {t('noChange')}</p>
        <div className="actions"><button className="btn" onClick={submit} disabled={state === 'sending'}>{t(state === 'sending' ? 'submitting' : 'submit')}</button><button className="btn ghost" onClick={() => setConfirm(false)}>{t('goBack')}</button></div></Dialog>}
    </div>
  );
}

export default function Quiz() {
  const { id } = useParams(), { t, pick } = useLanguage();
  const q = useApi(`/attempts/${id}`);
  useTitle(pick(q.data?.attempt, 'title') || t('quiz'));
  const [result, setResult] = useState(null);
  const done = useCallback((a) => { setResult(a); window.scrollTo(0, 0); }, []);
  if (q.error) return <main className="solo"><View q={q} /><Link to="/">{t('homeLink')}</Link></main>;
  return <View q={q}>{({ attempt }) => {
    const a = result || attempt;
    return a.status === 'submitted' ? <main className="solo"><Result attempt={a} /></main> : <main><Paper attempt={a} onDone={done} /></main>;
  }}</View>;
}
