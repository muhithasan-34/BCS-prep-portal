import { Link, useSearchParams } from 'react-router-dom';
import { useApi } from '../lib/api.js';
import { useLanguage } from '../lib/language.jsx';
import PracticeQuestion from '../components/PracticeQuestion.jsx';
import { Empty, StartButton, View, useTitle } from '../components/ui.jsx';

export default function Notebook() {
  const { t } = useLanguage();
  const [params, setParams] = useSearchParams();
  const type = params.get('type') === 'bookmarks' ? 'bookmarks' : 'mistakes';
  const q = useApi(`/notebook?type=${type}`);
  useTitle(t(type));
  return (
    <div className="narrow">
      <h1>{t('navNotebook')}</h1>
      <div className="tabs" role="tablist">{['mistakes', 'bookmarks'].map((k) => <button key={k} role="tab" aria-selected={type === k} onClick={() => setParams(k === 'mistakes' ? {} : { type: k }, { replace: true })}>{t(k)}</button>)}</div>
      <View q={q}>{({ questions }) => (questions.length ? (
        <>
          {type === 'mistakes' && <div className="actions between"><p>{t('mistakesCount', { n: questions.length })}</p><div><StartButton body={{ kind: 'review', count: 20, negative: true }}>{t('mistakesQuiz')}</StartButton></div></div>}
          {questions.map((x, i) => <PracticeQuestion key={x.id} q={x} n={i + 1} showTopic />)}
        </>
      ) : <Empty title={t(type === 'mistakes' ? 'noMistakes' : 'noBookmarks')}><p>{t(type === 'mistakes' ? 'noMistakesText' : 'noBookmarksText')}</p><Link className="btn" to="/syllabus">{t('chooseTopic')}</Link></Empty>)}</View>
    </div>
  );
}
