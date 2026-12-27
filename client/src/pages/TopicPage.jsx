import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { api, useApi } from '../lib/api.js';
import { useLanguage } from '../lib/language.jsx';
import QuestionList from '../components/QuestionList.jsx';
import { StartButton, View, useTitle } from '../components/ui.jsx';

function QuizSetup({ topicId, total, previous }) {
  const { t, n } = useLanguage();
  const [count, setCount] = useState(20), [negative, setNegative] = useState(true), [past, setPast] = useState(false);
  const max = past ? previous : total, size = Math.min(count, max);
  return (
    <section className="panel setup">
      <h2>{t('quizTitle')}</h2>
      <fieldset><legend>{t('quizCount')}</legend><div className="seg">{[10, 20, 30].map((s) => <label key={s}><input type="radio" name="count" checked={count === s} onChange={() => setCount(s)} /><span>{n(s)}</span></label>)}</div></fieldset>
      {previous > 0 && <fieldset><legend>{t('quizSource')}</legend><div className="seg wrap">{[false, true].map((v) => <label key={String(v)}><input type="radio" name="source" checked={past === v} onChange={() => setPast(v)} /><span>{t(v ? 'sourcePast' : 'sourceMixed')}</span></label>)}</div></fieldset>}
      <label className="check"><input type="checkbox" checked={negative} onChange={(e) => setNegative(e.target.checked)} /><span>{t('negative')}<small>{t('negativeHint')}</small></span></label>
      <p>{t('quizTime', { q: size, m: Math.ceil((size * 36) / 60) })}</p>
      <StartButton body={{ kind: 'topic', topicId, count, negative, source: past ? 'previous' : 'mixed' }} disabled={!max}>{t('startQuiz')}</StartButton>
    </section>
  );
}

function Bank({ slug, previous }) {
  const { t } = useLanguage(), q = useApi(`/topics/${slug}/questions`);
  return <View q={q}>{({ questions }) => <QuestionList questions={questions} filters={previous ? [['previous', t('fPrevious', { n: previous })]] : []} />}</View>;
}

export default function TopicPage() {
  const { slug } = useParams(), { t, pick } = useLanguage();
  const [params, setParams] = useSearchParams();
  const tab = ['bank', 'quiz'].includes(params.get('tab')) ? params.get('tab') : 'guide';
  const q = useApi(`/topics/${slug}`);
  useTitle(pick(q.data?.topic, 'name') || t('topic'));
  const mark = async (studied) => { q.setData({ ...q.data, studied }); try { await api(`/topics/${slug}/studied`, { method: 'PUT', body: { studied } }); } catch { q.reload(); } };
  return (
    <View q={q}>{({ topic, prev, next, total, previous, answered, right, studied }) => (
      <div className="narrow">
        <p className="crumb"><Link to={`/syllabus#${topic.subject.slug}`}>{pick(topic.subject, 'name')}</Link></p>
        <h1>{pick(topic, 'name')}</h1>
        <div className="tabs" role="tablist">{[['guide', t('tabGuide')], ['bank', t('tabBank', { n: total })], ['quiz', t('tabQuiz')]].map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setParams(k === 'guide' ? {} : { tab: k }, { replace: true })}>{l}</button>)}</div>
        {tab === 'guide' && <>
          <section className="guide">
            <h2>{t('inSyllabus')}</h2><p>{pick(topic, 'syllabus')}</p>
            <h2>{t('howToStudy')}</h2><p>{pick(topic, 'guide')}</p>
            <h2>{t('remember')}</h2><ul>{(pick(topic, 'points') || []).map((p) => <li key={p}>{p}</li>)}</ul>
          </section>
          <div className="actions"><button className="btn" onClick={() => setParams({ tab: 'bank' }, { replace: true })}>{t('practiseNow')}</button>
            <label className="check inline"><input type="checkbox" checked={studied} onChange={(e) => mark(e.target.checked)} /><span>{t('topicDone')}</span></label></div>
          <p className="fine">{answered ? t('topicProgress', { n: total, a: answered, r: right }) : t('topicUntouched')}</p>
        </>}
        {tab === 'bank' && <Bank slug={slug} previous={previous} />}
        {tab === 'quiz' && <QuizSetup topicId={topic.id} total={total} previous={previous} />}
        <nav className="pager" aria-label={t('otherTopics')}>{prev ? <Link to={`/topics/${prev.slug}`}><small>{t('prevTopic')}</small>{pick(prev, 'name')}</Link> : <span />}{next && <Link to={`/topics/${next.slug}`} className="end"><small>{t('nextTopic')}</small>{pick(next, 'name')}</Link>}</nav>
      </div>
    )}</View>
  );
}
