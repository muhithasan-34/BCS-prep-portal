import { Link } from 'react-router-dom';
import { useApi } from '../lib/api.js';
import { useLanguage } from '../lib/language.jsx';
import { StartButton, View, useTitle } from '../components/ui.jsx';
import { TodayExam } from './Dashboard.jsx';

function Row({ e, children }) {
  const { t, pick, dayName, weekName } = useLanguage();
  return <li><span className="date"><b>{dayName(e.dateKey)}</b><small>{weekName(e.dateKey)}</small></span><span className="exam-title"><strong>{pick(e, 'title')}</strong><small>{t('examFacts', { q: e.questions, m: e.durationMin })}</small></span><span className="exam-act">{children}</span></li>;
}

export default function Exams() {
  const { t, n } = useLanguage(), q = useApi('/exams');
  useTitle(t('examsTitle'));
  return (
    <>
      <div className="page-head"><div><h1>{t('examsTitle')}</h1><p>{t('examsText')}</p></div></div>
      <View q={q}>{({ exams }) => {
        const today = exams.find((e) => e.state === 'today'), next = exams.filter((e) => e.state === 'upcoming'), past = exams.filter((e) => e.state === 'past').reverse();
        return (
          <>
            {today && <TodayExam exam={today} />}
            <section className="panel mock"><div><h2>{t('mockTitle')}</h2><p>{t('mockText')}</p></div>
              <div className="actions"><div><StartButton body={{ kind: 'mock', count: 200 }}>{t('mock200')}</StartButton></div><div><StartButton className="btn ghost" body={{ kind: 'mock', count: 100 }}>{t('mock100')}</StartButton></div></div></section>
            <div className="two">
              <section><h2>{t('upcoming')}</h2><ul className="routine">{next.map((e) => <Row key={e.id} e={e} />)}</ul></section>
              <section><h2>{t('pastExams')}</h2><ul className="routine">{past.map((e) => (
                <Row key={e.id} e={e}>{e.attempt?.status === 'submitted' ? <Link to={`/quiz/${e.attempt.id}`}>{n(e.attempt.score)}/{n(e.questions)}</Link>
                  : <StartButton className="btn ghost small" body={{ kind: 'daily', dailyExamId: e.id }}>{t(e.attempt ? 'continue' : 'practise')}</StartButton>}
                  {e.takers > 0 && <Link className="fine" to={`/exams/${e.id}`}>{t('meritList')}</Link>}</Row>))}</ul></section>
            </div>
          </>
        );
      }}</View>
    </>
  );
}
