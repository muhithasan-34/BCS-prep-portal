import { BookOpen, CalendarCheck, ChartNoAxesColumn, FileClock, House, LogOut, NotebookPen, Settings2, UserRound } from 'lucide-react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../lib/auth.jsx';
import { useLanguage } from '../lib/language.jsx';
import { LanguageSwitch, ThemeSwitch } from './Switches.jsx';

export function Logo() {
  const { t } = useLanguage();
  return <span className="logo"><img src="/favicon.svg" alt="" width="30" height="30" />{t('appName')}</span>;
}
const NAV = [['/', House, 'navHome'], ['/syllabus', BookOpen, 'navSyllabus'], ['/papers', FileClock, 'navPapers'], ['/exams', CalendarCheck, 'navExams'], ['/notebook', NotebookPen, 'navNotebook'], ['/progress', ChartNoAxesColumn, 'navProgress']];

export default function Layout() {
  const { user, logout } = useAuth(), { t } = useLanguage();
  return (
    <div className="shell">
      <a className="skip" href="#main">{t('skip')}</a>
      <aside className="side">
        <Link to="/" className="plain"><Logo /></Link>
        <nav aria-label={t('mainMenu')}>
          {NAV.map(([to, Icon, label]) => <NavLink key={to} to={to} end={to === '/'}><Icon size={20} aria-hidden="true" /><span>{t(label)}</span></NavLink>)}
          {user.role === 'admin' && <NavLink to="/admin" className="desk"><Settings2 size={20} aria-hidden="true" /><span>{t('navAdmin')}</span></NavLink>}
        </nav>
        <div className="side-tools"><ThemeSwitch /><LanguageSwitch /><button className="icon-btn" onClick={logout} aria-label={t('logout')} title={t('logout')}><LogOut size={19} aria-hidden="true" /></button></div>
        <NavLink to="/account" className="who" title={t('navAccount')}><UserRound size={20} aria-hidden="true" /><span>{user.name}</span></NavLink>
      </aside>
      <header className="topbar"><Link to="/" className="plain"><Logo /></Link><span className="topbar-end">
        {user.role === 'admin' && <Link className="icon-btn" to="/admin" aria-label={t('navAdmin')}><Settings2 size={20} aria-hidden="true" /></Link>}
        <ThemeSwitch /><LanguageSwitch />
        <Link className="icon-btn" to="/account" aria-label={t('navAccount')}><UserRound size={20} aria-hidden="true" /></Link></span></header>
      <main id="main" tabIndex={-1}><Outlet /></main>
    </div>
  );
}
