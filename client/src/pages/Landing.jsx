import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { useApi } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { useLanguage } from '../lib/language.jsx';
import { Logo } from '../components/Layout.jsx';
import Options from '../components/Options.jsx';
import { LanguageSwitch, ThemeSwitch } from '../components/Switches.jsx';
import { useTitle } from '../components/ui.jsx';

const DEMO = { text: 'কবি যশোরাজ খান বৈষ্ণবপদ রচনা করেন কোন ভাষায়?', options: ['ব্রজবুলি', 'বাংলা', 'সংস্কৃত', 'হিন্দি'], answer: 0, why: 'ব্রজবুলি বাংলা ও মৈথিলির মিশ্রণে তৈরি একটি কৃত্রিম কবিভাষা। বাংলায় এ ভাষার প্রথম দিকের পদকর্তা যশোরাজ খান।' };

export function PasswordField({ label, hint, ...input }) {
  const { t } = useLanguage();
  const [show, setShow] = useState(false), id = `${input.name}-hint`;
  return (
    <div className="field">
      <label>{label}<input type={show ? 'text' : 'password'} required aria-describedby={hint ? id : undefined} {...input} /></label>
      <button type="button" className="icon-btn" onClick={() => setShow(!show)} aria-label={t(show ? 'hidePassword' : 'showPassword')} aria-pressed={show}>{show ? <EyeOff size={19} aria-hidden="true" /> : <Eye size={19} aria-hidden="true" />}</button>
      {hint && <small id={id}>{hint}</small>}
    </div>
  );
}

function AuthForm({ mode, setMode }) {
  const { login, register } = useAuth(), { t } = useLanguage();
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  const isNew = mode === 'register';
  const send = async (e) => {
    e.preventDefault(); setBusy(true); setError('');
    const body = Object.fromEntries(new FormData(e.currentTarget));
    try { await (isNew ? register(body) : login(body)); } catch (err) { setError(err.message); setBusy(false); }
  };
  return (
    <form className="auth" id="start" onSubmit={send}>
      <h2>{t(isNew ? 'startTitle' : 'welcomeBack')}</h2>
      {isNew && <label>{t('name')}<input name="name" required minLength={2} maxLength={60} autoComplete="name" /></label>}
      <label>{t('email')}<input name="email" type="email" required autoComplete="email" /></label>
      <PasswordField key={mode} label={t('password')} name="password" minLength={isNew ? 8 : undefined} autoComplete={isNew ? 'new-password' : 'current-password'} hint={isNew ? t('passwordHint') : ''} />
      {error && <p className="field-error" role="alert">{error}</p>}
      <button className="btn wide" disabled={busy}>{t(busy ? 'wait' : isNew ? 'signUp' : 'logIn')}</button>
      <p className="switch">{t(isNew ? 'haveAccount' : 'newHere')} <button type="button" className="link" onClick={() => { setMode(isNew ? 'login' : 'register'); setError(''); }}>{t(isNew ? 'logIn' : 'signUp')}</button></p>
    </form>
  );
}

export default function Landing() {
  const { t, n, pick } = useLanguage();
  useTitle(t('landingTitle'));
  const { data } = useApi('/syllabus');
  const [chosen, setChosen] = useState(null), [mode, setMode] = useState('register');
  const topics = data?.subjects.flatMap((s) => s.topics) || [];
  const sum = (k) => topics.reduce((a, x) => a + x[k], 0);
  return (
    <div className="landing">
      <header><Logo /><span className="landing-tools"><ThemeSwitch /><LanguageSwitch /><a href="#start" onClick={() => setMode('login')}>{t('login')}</a></span></header>
      <main>
        <section className="hero">
          <div className="hero-copy">
            <h1>{t('heroTitle')}</h1>
            <p>{t('heroText')}</p>
            <div className="try">
              <p className="fine">{t('tryOne')}</p>
              <p className="try-q" lang="bn">{DEMO.text}</p>
              <Options name="demo" options={DEMO.options} selected={chosen} answer={chosen === null ? null : DEMO.answer} onSelect={setChosen} />
              {chosen !== null && <p className="explain" role="status"><strong>{t(chosen === DEMO.answer ? 'isRight' : 'isWrong')}</strong> {DEMO.why}</p>}
            </div>
          </div>
          <AuthForm mode={mode} setMode={setMode} />
        </section>
        {data && <section className="outline">
          <h2>{t('landingCounts', { t: topics.length, q: sum('questions'), p: sum('previous') })}</h2>
          <ul>{data.subjects.map((s) => <li key={s.id}><span>{pick(s, 'name')}</span><b>{n(s.marks)}</b></li>)}</ul>
          <p className="fine">{t('marksNote')}</p>
        </section>}
      </main>
    </div>
  );
}
