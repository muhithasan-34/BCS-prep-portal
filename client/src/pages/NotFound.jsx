import { Link } from 'react-router-dom';
import { useLanguage } from '../lib/language.jsx';
import { Empty, useTitle } from '../components/ui.jsx';

export default function NotFound() {
  const { t } = useLanguage();
  useTitle(t('notFoundTitle'));
  return <Empty title={t('notFound')}><p>{t('notFoundText')}</p><Link className="btn" to="/">{t('homeLink')}</Link></Empty>;
}
