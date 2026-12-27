import { Link } from 'react-router-dom';
import { useLanguage } from '../lib/language.jsx';

// The whole syllabus as one OMR sheet: a bubble per topic, filled as far as it is mastered.
export default function SyllabusSheet({ subjects }) {
  const { t, n, pick } = useLanguage();
  return (
    <div className="sheet">
      {subjects.map((s) => (
        <div className="sheet-row" key={s.id}>
          <span className="sheet-name">{pick(s, 'short')}</span>
          <span className="sheet-bubbles">
            {s.topics.map((x, i) => (
              <Link key={x.id} to={`/topics/${x.slug}`} title={`${pick(x, 'name')}: ${n(x.mastery)}%`} aria-label={t('bubbleLabel', { name: pick(x, 'name'), v: x.mastery })}
                className={`sheet-bubble${x.mastery >= 55 ? ' dark' : ''}${x.studied ? ' studied' : ''}`} style={{ '--level': `${x.mastery}%` }}><b>{n(i + 1)}</b></Link>
            ))}
          </span>
          <span className="sheet-pct">{n(s.mastery)}%</span>
        </div>
      ))}
    </div>
  );
}
