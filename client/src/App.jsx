import { Suspense, lazy, useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './lib/auth.jsx';
import Layout from './components/Layout.jsx';
import { Loading } from './components/ui.jsx';
import Landing from './pages/Landing.jsx';
import Dashboard from './pages/Dashboard.jsx';

// Pages load when first opened, so the first visit stays light on mobile data.
const Syllabus = lazy(() => import('./pages/Syllabus.jsx'));
const TopicPage = lazy(() => import('./pages/TopicPage.jsx'));
const Papers = lazy(() => import('./pages/Papers.jsx'));
const Paper = lazy(() => import('./pages/Paper.jsx'));
const Quiz = lazy(() => import('./pages/Quiz.jsx'));
const Exams = lazy(() => import('./pages/Exams.jsx'));
const Leaderboard = lazy(() => import('./pages/Leaderboard.jsx'));
const Notebook = lazy(() => import('./pages/Notebook.jsx'));
const Progress = lazy(() => import('./pages/Progress.jsx'));
const Account = lazy(() => import('./pages/Account.jsx'));
const Admin = lazy(() => import('./pages/Admin.jsx'));
const NotFound = lazy(() => import('./pages/NotFound.jsx'));

export default function App() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  if (user === undefined) return <Loading />;
  if (!user) return <Routes><Route path="*" element={<Landing />} /></Routes>;
  return (
    <Suspense fallback={<Loading />}>
      <Routes>
        <Route path="/quiz/:id" element={<Quiz key={pathname} />} />
        <Route element={<Layout />}>
          <Route path="/" element={<Dashboard />} />
          <Route path="/syllabus" element={<Syllabus />} />
          <Route path="/topics/:slug" element={<TopicPage key={pathname} />} />
          <Route path="/papers" element={<Papers />} />
          <Route path="/papers/:no" element={<Paper key={pathname} />} />
          <Route path="/exams" element={<Exams />} />
          <Route path="/exams/:id" element={<Leaderboard />} />
          <Route path="/notebook" element={<Notebook />} />
          <Route path="/progress" element={<Progress />} />
          <Route path="/account" element={<Account />} />
          <Route path="/admin" element={user.role === 'admin' ? <Admin /> : <Navigate to="/" replace />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
