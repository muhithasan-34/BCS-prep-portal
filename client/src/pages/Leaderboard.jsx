import { ArrowLeft } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { useApi } from '../lib/api.js';
import { useLanguage } from '../lib/language.jsx';
import { Empty, View, useTitle } from '../components/ui.jsx';

export default function Leaderboard() {
  const { t, n, pick, clock, dayName } = useLanguage();
  useTitle(t('meritList'));
  const q = useApi(`/exams/${useParams().id}/leaderboard`);
  return (
    <div className="narrow"><p className="crumb"><Link to="/exams"><ArrowLeft size={16} aria-hidden="true" /> {t('examsTitle')}</Link></p>
      <View q={q}>{({ exam, rows, total, myRank, myAttempt }) => (
        <>
          <h1>{t('meritList')}</h1><p>{dayName(exam.dateKey)}: {pick(exam, 'title')}</p>
          {myRank && <section className="score"><p className="score-main"><strong>{n(myRank)}</strong><span>{t('myRank', { n: total })}</span></p><Link className="btn ghost small" to={`/quiz/${myAttempt}`}>{t('mySheet')}</Link></section>}
          {rows.length ? <div className="table-wrap"><table><thead><tr><th>{t('rank')}</th><th>{t('name')}</th><th>{t('right')}</th><th>{t('wrong')}</th><th>{t('marks')}</th><th>{t('time')}</th></tr></thead>
            <tbody>{rows.map((r) => <tr key={r.rank} className={r.me ? 'me' : ''}><td>{n(r.rank)}</td><td>{r.name}{r.me && ` (${t('you')})`}</td><td>{n(r.right)}</td><td>{n(r.wrong)}</td><td><b>{n(r.score)}</b></td><td>{clock(r.timeTakenSec)}</td></tr>)}</tbody></table></div>
            : <Empty title={t('nobodyYet')}><Link className="btn" to="/exams">{t('toExamList')}</Link></Empty>}
          <p className="fine">{t('tieRule')}</p>
        </>)}</View></div>
  );
}
