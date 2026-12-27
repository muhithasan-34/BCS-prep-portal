import { useState } from 'react';
import { Bookmark } from 'lucide-react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useLanguage } from '../lib/language.jsx';
import Options from './Options.jsx';
import ReportButton from './ReportButton.jsx';

export function BookmarkButton({ id, initial }) {
  const { t } = useLanguage();
  const [on, setOn] = useState(initial);
  const toggle = async () => { setOn(!on); try { await api(`/questions/${id}/bookmark`, { method: 'PUT', body: { bookmarked: !on } }); } catch { setOn(on); } };
  const label = t(on ? 'removeBookmark' : 'addBookmark');
  return <button className={`icon-btn${on ? ' on' : ''}`} onClick={toggle} aria-pressed={on} aria-label={label} title={label}><Bookmark size={19} aria-hidden="true" fill={on ? 'currentColor' : 'none'} /></button>;
}

// Where a question comes from: a real exam, or practice written for this app.
export function QuestionTags({ q, showTopic }) {
  const { t, lang, pick, ordinal } = useLanguage();
  return (
    <p className="tags">
      {q.bcsNo ? <Link className="tag year" to={`/papers/${q.bcsNo}`}>{t('bcsTag', { no: ordinal(q.bcsNo) })}</Link> : q.exam ? <span className="tag">{q.exam[lang] || q.exam.bn}</span> : <span className="tag quiet">{t('practiceTag')}</span>}
      {q.asOf && <span className="tag quiet">{t('asOf', { d: q.asOf })}</span>}
      {showTopic && q.topic && <Link className="tag" to={`/topics/${q.topic.slug}`}>{pick(q.topic, 'name')}</Link>}
    </p>
  );
}

// One question from the bank: pick a bubble, the server compares it with the stored key.
export default function PracticeQuestion({ q, n: number, showTopic, onChecked }) {
  const { t, n } = useLanguage();
  const [selected, setSelected] = useState(null), [result, setResult] = useState(null), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const check = async (i) => {
    if (busy) return;
    setSelected(i); setBusy(true); setError('');
    try { const r = await api(`/questions/${q.id}/check`, { method: 'POST', body: { selected: i } }); setResult(r); if (i !== null) onChecked?.(q.id, r.correct); }
    catch (e) { setError(e.message); setSelected(null); }
    setBusy(false);
  };
  return (
    <article className="question">
      <header><span className="qno">{n(number)}</span><h3>{q.text}</h3><BookmarkButton id={q.id} initial={q.bookmarked} /></header>
      <div className="q-body">
        <QuestionTags q={q} showTopic={showTopic} />
        <Options name={`p-${q.id}`} options={q.options} selected={selected} answer={result?.answerIndex} onSelect={check} disabled={busy} />
        {error && <p className="field-error" role="alert">{error}</p>}
        {result ? <>
          <div className="explain" role="status"><strong>{t(result.correct === null ? 'explanation' : result.correct ? 'isRight' : 'isWrong')}</strong> {result.explanation}</div>
          <div className="q-links"><button className="link" onClick={() => { setSelected(null); setResult(null); }}>{t('again')}</button><ReportButton id={q.id} /></div>
        </> : <button className="link" onClick={() => check(null)} disabled={busy}>{t('showAnswer')}</button>}
      </div>
    </article>
  );
}
