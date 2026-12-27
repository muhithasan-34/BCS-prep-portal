import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useApi } from '../lib/api.js';
import { useLanguage } from '../lib/language.jsx';
import { Bar, Empty, View, useTitle } from '../components/ui.jsx';

function Trend({ rows }) {
  const { t, n, pick } = useLanguage(), list = [...rows].reverse();
  return <div className="trend" role="img" aria-label={t('trendLabel', { n: list.length, list: list.map((r) => n(r.percent)).join(', ') })}>
    {list.map((r) => <span key={r.id} title={`${pick(r, 'title')}: ${n(r.percent)}%`}><i style={{ height: `${Math.max(2, r.percent)}%` }} /></span>)}</div>;
}
const KINDS = [['', 'all'], ['daily', 'kDaily'], ['paper', 'kPaper'], ['mock', 'kMock'], ['topic', 'kTopic'], ['subject', 'kSubject'], ['review', 'kReview']];

function History() {
  const { t, n, pick, dateTime } = useLanguage();
  const [kind, setKind] = useState(''), [page, setPage] = useState(1);
  const q = useApi(`/attempts?page=${page}&kind=${kind}`);
  return (
    <section><h2>{t('allResults')}</h2>
      <div className="filters" role="group" aria-label={t('filterResults')}>{KINDS.map(([k, l]) => <button key={k} aria-pressed={kind === k} onClick={() => { setKind(k); setPage(1); }}>{t(l)}</button>)}</div>
      <View q={q}>{({ attempts, pages }) => (attempts.length ? <>
        <ul className="routine">{attempts.map((a) => <li key={a.id}><span className="exam-title"><strong>{pick(a, 'title')}</strong><small>{dateTime(a.startedAt)}{a.status === 'submitted' && `. ${t('resultLine', { r: a.right, w: a.wrong, s: a.skipped })}`}</small></span>
          <span className="exam-act">{a.status === 'submitted' ? <Link to={`/quiz/${a.id}`}>{n(a.score)}/{n(a.total)}</Link> : <Link className="btn small" to={`/quiz/${a.id}`}>{t('continue')}</Link>}</span></li>)}</ul>
        {pages > 1 && <div className="actions between"><button className="btn ghost small" disabled={page === 1} onClick={() => setPage(page - 1)}>{t('newer')}</button><span>{t('page', { a: page, b: pages })}</span><button className="btn ghost small" disabled={page === pages} onClick={() => setPage(page + 1)}>{t('older')}</button></div>}
      </> : <p>{t('noResults')}</p>)}</View></section>
  );
}

export default function Progress() {
  const { t, n, pick } = useLanguage(), q = useApi('/progress');
  useTitle(t('navProgress'));
  return (
    <><h1>{t('navProgress')}</h1>
      <View q={q}>{(p) => { const s = p.totals; return (
        <>
          <dl className="stats"><div><dt>{t('sKnown')}</dt><dd>{n(s.known)}<small>/{n(s.questions)}</small></dd></div><div><dt>{t('sStudied')}</dt><dd>{n(s.studied)}<small>/{n(s.topics)}</small></dd></div><div><dt>{t('sAverage')}</dt><dd>{s.average === null ? '…' : `${n(s.average)}%`}</dd></div><div><dt>{t('kDaily')}</dt><dd>{n(s.dailyExams)}</dd></div><div><dt>{t('sStreak')}</dt><dd>{n(s.streak)}<small> {t('days')}</small></dd></div></dl>
          <div className="two">
            <section className="panel"><h2>{t('subjectState')}</h2><table className="plain-table"><thead><tr><th>{t('subject')}</th><th>{t('mastery')}</th><th>{t('accuracy')}</th></tr></thead><tbody>{p.subjects.map((x) => <tr key={x.id}><td><Link to={`/syllabus#${x.slug}`}>{pick(x, 'short')}</Link></td><td><span className="bar-cell"><Bar value={x.mastery} label={pick(x, 'short')} />{n(x.mastery)}%</span></td><td>{x.accuracy === null ? t('notStarted') : `${n(x.accuracy)}%`}</td></tr>)}</tbody></table>
              <p className="fine">{t('stateNote')}</p></section>
            <section className="panel"><h2>{t('lastMarks', { n: 20 })}</h2>{p.recent.length ? <Trend rows={p.recent} /> : <Empty title={t('noExams')}><Link className="btn" to="/exams">{t('takeToday')}</Link></Empty>}</section>
          </div>
        </>); }}</View>
      <History /></>
  );
}
