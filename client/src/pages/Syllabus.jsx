import { useState } from 'react';
import { Check } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useApi } from '../lib/api.js';
import { useLanguage } from '../lib/language.jsx';
import { Bar, Empty, StartButton, View, useTitle } from '../components/ui.jsx';

export default function Syllabus() {
  const { t, pick } = useLanguage();
  useTitle(t('navSyllabus'));
  const [find, setFind] = useState('');
  const syllabus = useApi('/syllabus'), progress = useApi('/progress');
  const mine = new Map(progress.data?.subjects.flatMap((s) => s.topics).map((x) => [x.id, x]));
  const needle = find.trim().toLowerCase();
  // Searching works in both languages, whichever one is on screen.
  const matches = (s, x) => !needle || [x.name, x.nameEn, x.syllabus, x.syllabusEn, s.name, s.nameEn].join(' ').toLowerCase().includes(needle);
  return (
    <>
      <div className="page-head"><div><h1>{t('navSyllabus')}</h1><p>{t('syllabusLine')}</p></div>
        <input type="search" value={find} onChange={(e) => setFind(e.target.value)} placeholder={t('findTopic')} aria-label={t('findTopic')} /></div>
      <View q={syllabus}>{({ subjects }) => {
        const shown = subjects.map((s) => ({ ...s, hits: s.topics.filter((x) => matches(s, x)) })).filter((s) => s.hits.length);
        if (!shown.length) return <Empty title={t('noTopic')}><p>{t('otherWord')}</p></Empty>;
        return (
          <>
            <nav className="jump" aria-label={t('jumpTo')}>{shown.map((s) => <a key={s.id} href={`#${s.slug}`}>{pick(s, 'short')}</a>)}</nav>
            {shown.map((s) => (
              <section className="subject" key={s.id} id={s.slug}>
                <header><div><h2>{pick(s, 'name')}</h2><p>{t('subjectFacts', { m: s.marks, t: s.topics.length })}</p></div>
                  <div><StartButton className="btn ghost small" body={{ kind: 'subject', subjectId: s.id, count: 20, negative: true }}>{t('quiz20')}</StartButton></div></header>
                <ul>{s.hits.map((x) => { const m = mine.get(x.id); return (
                  <li key={x.id}><Link to={`/topics/${x.slug}`}>
                    <span className={`tick${m?.studied ? ' on' : ''}`}>{m?.studied && <Check size={15} strokeWidth={3} aria-label={t('studiedTick')} />}</span>
                    <span className="topic-text"><strong>{pick(x, 'name')}</strong><small>{pick(x, 'syllabus')}</small></span>
                    <span className="topic-meta">{m && <Bar value={m.mastery} label={t('mastery')} />}<small>{t('knownOf', { a: m?.known || 0, b: x.questions })}</small></span>
                  </Link></li>); })}</ul>
              </section>
            ))}
          </>
        );
      }}</View>
    </>
  );
}
