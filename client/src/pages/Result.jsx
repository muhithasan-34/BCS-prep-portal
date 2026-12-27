import { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../lib/language.jsx';
import { BookmarkButton, QuestionTags } from '../components/PracticeQuestion.jsx';
import Options from '../components/Options.jsx';
import ReportButton from '../components/ReportButton.jsx';

const kindOf = (i) => (i.selected === null ? 'skipped' : i.selected === i.answerIndex ? 'right' : 'wrong');
const tally = (items, keyOf) => Object.values(items.reduce((m, i) => {
  const group = keyOf(i), row = (m[group.slug] ??= { ...group, count: 0, right: 0 });
  row.count += 1; if (kindOf(i) === 'right') row.right += 1;
  return m;
}, {})).sort((x, y) => x.right / x.count - y.right / y.count);
const BACK = { daily: '/exams', mock: '/exams' };

export default function Result({ attempt: a }) {
  const { t, n, pick, clock } = useLanguage();
  const [filter, setFilter] = useState('all'), [shown, setShown] = useState(30);
  const topics = tally(a.items, (i) => i.topic), subjects = tally(a.items, (i) => i.topic.subject);
  const back = a.kind === 'topic' ? `/topics/${topics[0].slug}?tab=quiz` : a.kind === 'paper' ? `/papers/${a.bcsNo}` : BACK[a.kind] || '/';
  const list = a.items.map((it, i) => ({ ...it, n: i + 1 })).filter((i) => filter === 'all' || kindOf(i) === filter);
  return (
    <>
      <p className="crumb"><Link to={back}><ArrowLeft size={16} aria-hidden="true" /> {t('goBack')}</Link></p>
      <h1>{pick(a, 'title')}</h1>
      <section className="score">
        <p className="score-main"><strong>{n(a.score)}</strong><span>{t('outOf', { n: a.total })}</span></p>
        <dl><div className="r"><dt>{t('right')}</dt><dd>{n(a.right)}</dd></div><div className="w"><dt>{t('wrong')}</dt><dd>{n(a.wrong)}</dd></div><div><dt>{t('skipped')}</dt><dd>{n(a.skipped)}</dd></div><div><dt>{t('time')}</dt><dd>{clock(a.timeTakenSec)}</dd></div></dl>
        <div className="strip" aria-hidden="true">{a.items.map((i) => <i key={i.id} className={kindOf(i)} />)}</div>
        {a.negativeMark > 0 && <p className="fine">{t('workings', { r: a.right, w: a.wrong, x: a.negativeMark, s: a.score })}</p>}
        {a.kind === 'daily' && !a.ranked && <p className="fine">{t('notRanked')}</p>}
      </section>
      {subjects.length > 1 && <section className="panel"><h2>{t('bySubject')}</h2><ul className="links">{subjects.map((s) => <li key={s.slug}><Link to={`/syllabus#${s.slug}`}><span>{pick(s, 'name')}</span><b>{n(s.right)}/{n(s.count)}</b></Link></li>)}</ul></section>}
      {subjects.length === 1 && topics.length > 1 && <section className="panel"><h2>{t('byTopic')}</h2><ul className="links">{topics.map((x) => <li key={x.slug}><Link to={`/topics/${x.slug}`}><span>{pick(x, 'name')}</span><b>{n(x.right)}/{n(x.count)}</b></Link></li>)}</ul></section>}
      <div className="filters" role="group" aria-label={t('filterAnswers')}>{[['all', t('all'), a.total], ['wrong', t('wrong'), a.wrong], ['skipped', t('skipped'), a.skipped], ['right', t('right'), a.right]].map(([k, l, c]) => <button key={k} aria-pressed={filter === k} onClick={() => { setFilter(k); setShown(30); }}>{t('withCount', { label: l, n: c })}</button>)}</div>
      {!list.length && <p>{t('emptyList')}</p>}
      {list.slice(0, shown).map((it) => (
        <article className="question" key={it.id}><header><span className="qno">{n(it.n)}</span><h3>{it.text}</h3><BookmarkButton id={it.id} initial={it.bookmarked} /></header>
          <div className="q-body"><QuestionTags q={it} showTopic />
            <Options name={it.id} options={it.options} selected={it.selected} answer={it.answerIndex} onSelect={() => {}} />
            {it.selected === null && <p className="fine">{t('notAnswered')}</p>}
            <div className="explain"><strong>{t('explanation')}</strong> {it.explanation}</div>
            <div className="q-links"><ReportButton id={it.id} /></div></div></article>
      ))}
      {shown < list.length && <button className="btn ghost wide" onClick={() => setShown(shown + 30)}>{t('more', { n: list.length - shown })}</button>}
    </>
  );
}
