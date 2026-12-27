import { useMemo, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { useApi } from '../lib/api.js';
import { useLanguage } from '../lib/language.jsx';
import QuestionList from '../components/QuestionList.jsx';
import { StartButton, View, useTitle } from '../components/ui.jsx';

function Reader({ data, no }) {
  const { t, n, pick, ordinal } = useLanguage();
  const [subject, setSubject] = useState('');
  const questions = useMemo(() => data.questions.filter((q) => !subject || q.topic.subject === subject), [data, subject]);
  const { year } = data.paper;
  return (
    <>
      <div className="page-head"><div><h1>{t('paperName', { no: ordinal(no) })}</h1><p>{year ? t('paperFacts', { y: n(year), n: data.questions.length }) : t('paperFactsNoYear', { n: data.questions.length })}</p></div>
        {data.questions.length >= 50 && <div><StartButton body={{ kind: 'paper', bcsNo: no }}>{t('sitPaper')}</StartButton></div>}</div>
      <QuestionList questions={questions} filters={[]} showTopic extra={
        <select value={subject} onChange={(e) => setSubject(e.target.value)} aria-label={t('subject')}><option value="">{t('allSubjects')}</option>{data.subjects.map((s) => <option key={s.slug} value={s.slug}>{pick(s, 'name')} ({n(s.count)})</option>)}</select>} />
    </>
  );
}
export default function Paper() {
  const no = Number(useParams().no), { t, ordinal } = useLanguage();
  const q = useApi(`/papers/${no}`);
  useTitle(t('paperName', { no: ordinal(no) }));
  return <div className="narrow"><p className="crumb"><Link to="/papers"><ArrowLeft size={16} aria-hidden="true" /> {t('papersTitle')}</Link></p><View q={q}>{(data) => <Reader data={data} no={no} />}</View></div>;
}
