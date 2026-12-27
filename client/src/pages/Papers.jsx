import { Link } from 'react-router-dom';
import { useApi } from '../lib/api.js';
import { useLanguage } from '../lib/language.jsx';
import { Empty, StartButton, View, useTitle } from '../components/ui.jsx';

export default function Papers() {
  const { t, n, ordinal } = useLanguage(), q = useApi('/papers');
  useTitle(t('papersTitle'));
  return (
    <>
      <div className="page-head"><div><h1>{t('papersTitle')}</h1><p>{t('papersText')}</p></div></div>
      <View q={q}>{({ papers }) => (papers.length ? (
        <ul className="routine papers">{papers.map((p) => (
          <li key={p.no}>
            <span className="paper-no" aria-hidden="true">{n(p.no)}</span>
            <span className="exam-title"><strong>{t('paperName', { no: ordinal(p.no) })}</strong>
              <small>{p.year ? t('paperFacts', { y: n(p.year), n: p.total }) : t('paperFactsNoYear', { n: p.total })}{p.best && <>. {t('paperBest', { a: p.best.score, b: p.best.total })}</>}</small></span>
            <span className="exam-act row-btns"><Link to={`/papers/${p.no}`}>{t('readPaper')}</Link>{p.total >= 50 && <StartButton className="btn ghost small" body={{ kind: 'paper', bcsNo: p.no }}>{t(p.open ? 'continue' : 'sitPaper')}</StartButton>}</span>
          </li>))}</ul>
      ) : <Empty title={t('noPapers')} />)}</View>
    </>
  );
}
