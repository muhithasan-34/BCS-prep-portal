import { useMemo, useState } from 'react';
import { useLanguage } from '../lib/language.jsx';
import PracticeQuestion from './PracticeQuestion.jsx';
import { Empty } from './ui.jsx';

// A practice list with filters. Shared by the topic bank and the past-paper reader.
export default function QuestionList({ questions, filters, extra, showTopic }) {
  const { t } = useLanguage();
  const [filter, setFilter] = useState('all'), [shown, setShown] = useState(10), [done, setDone] = useState({});
  // The list is frozen per filter choice, so an answered question does not vanish while it is being read.
  const list = useMemo(() => questions.filter((x) => {
    const last = done[x.id] ?? x.lastCorrect;
    return filter === 'all' || (filter === 'new' && last === null) || (filter === 'wrong' && last === false) || (filter === 'previous' && x.bcsNo);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [questions, filter]);
  const tried = Object.values(done);
  const buttons = [['all', t('all')], ...filters, ['new', t('fNew')], ['wrong', t('fWrong')]];
  return (
    <>
      <div className="filters" role="group" aria-label={t('filterLabel')}>
        {extra}
        {buttons.map(([k, l]) => <button key={k} aria-pressed={filter === k} onClick={() => { setFilter(k); setShown(10); }}>{l}</button>)}
        {tried.length > 0 && <span role="status">{t('sessionScore', { a: tried.filter(Boolean).length, b: tried.length })}</span>}
      </div>
      {!list.length && <Empty title={t('emptyList')}><p>{t('emptyListHint')}</p></Empty>}
      {list.slice(0, shown).map((x, i) => <PracticeQuestion key={`${filter}${x.id}`} q={x} n={i + 1} showTopic={showTopic} onChecked={(id, ok) => setDone((d) => ({ ...d, [id]: ok }))} />)}
      {shown < list.length && <button className="btn ghost wide" onClick={() => setShown(shown + 10)}>{t('more', { n: list.length - shown })}</button>}
    </>
  );
}
