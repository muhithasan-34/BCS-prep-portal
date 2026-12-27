import { Link } from 'react-router-dom';
import { useApi } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { useLanguage } from '../lib/language.jsx';
import SyllabusSheet from '../components/SyllabusSheet.jsx';
import { StartButton, View, useTitle } from '../components/ui.jsx';

export function TodayExam({ exam }) {
  const { t, n, pick } = useLanguage(), a = exam.attempt;
  return (
    <section className="today">
      <div><p className="today-label">{t('todayExam')}</p><h2>{pick(exam, 'title')}</h2>
        <p>{t('todayFacts', { q: exam.questions, m: exam.durationMin, x: exam.negativeMark })}</p></div>
      <div className="today-action">
        {a?.status === 'submitted' ? <><p className="today-score">{n(a.score)}<small> / {n(exam.questions)}</small></p><Link className="btn light" to={`/exams/${exam.id}`}>{t('seeMerit')}</Link></>
          : <StartButton className="btn light" body={{ kind: 'daily', dailyExamId: exam.id }}>{t(a ? 'continueExam' : 'startExam')}</StartButton>}
      </div>
    </section>
  );
}

export default function Dashboard() {
  const { user } = useAuth(), { t, n, pick, weekShort } = useLanguage();
  useTitle(t('navHome'));
  const progress = useApi('/progress'), exams = useApi('/exams');
  return (
    <>
      <h1>{t('hello', { name: user.name })}</h1>
      <View q={exams}>{(d) => { const today = d.exams.find((e) => e.state === 'today'); return today ? <TodayExam exam={today} /> : null; }}</View>
      <View q={progress}>{(p) => {
        const next = p.subjects.flatMap((s) => s.topics).find((x) => !x.studied && x.seen === 0);
        const targets = p.weak.length ? p.weak : next ? [next] : [];
        return (
          <div className="home-grid">
            <section className="panel">
              <div className="panel-head"><h2>{t('yourSheet')}</h2><Link to="/syllabus">{t('fullSyllabus')}</Link></div>
              <SyllabusSheet subjects={p.subjects} />
              <p className="fine">{t('sheetNote')}</p>
            </section>
            <div className="home-side">
              <section className="panel">
                <h2>{p.totals.streak ? t('streakOn', { n: p.totals.streak }) : t('streakOff')}</h2>
                <ol className="week">{p.week.map((d) => <li key={d.dateKey} className={d.active ? 'on' : ''}><i aria-hidden="true" /><span>{weekShort(d.dateKey)}</span><span className="sr">{t(d.active ? 'dayDone' : 'dayNot')}</span></li>)}</ol>
              </section>
              <section className="panel">
                <h2>{t(p.weak.length ? 'weakTitle' : 'beginHere')}</h2>
                {targets.length ? <ul className="links">{targets.map((x) => <li key={x.id}><Link to={`/topics/${x.slug}`}><span>{pick(x, 'name')}</span>{x.accuracy !== null && <b>{n(x.accuracy)}%</b>}</Link></li>)}</ul> : <p>{t('allStarted')}</p>}
              </section>
            </div>
          </div>
        );
      }}</View>
    </>
  );
}
