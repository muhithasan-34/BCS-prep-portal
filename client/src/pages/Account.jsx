import { useState } from 'react';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { useLanguage } from '../lib/language.jsx';
import { useTheme } from '../lib/theme.jsx';
import { Dialog, useTitle } from '../components/ui.jsx';
import { PasswordField } from './Landing.jsx';

// Sends one form and shows its outcome beside it.
function useForm(send) {
  const [state, set] = useState({ busy: false, error: '', done: '' });
  const onSubmit = async (e) => {
    e.preventDefault(); const form = e.currentTarget;
    set({ busy: true, error: '', done: '' });
    try { set({ busy: false, error: '', done: await send(Object.fromEntries(new FormData(form)), form) || '' }); }
    catch (err) { set({ busy: false, error: err.message, done: '' }); }
  };
  const note = state.error ? <p className="field-error" role="alert">{state.error}</p> : state.done ? <p className="field-ok" role="status">{state.done}</p> : null;
  return { busy: state.busy, onSubmit, note };
}

function Choice({ legend, name, value, onChange, options }) {
  return <fieldset><legend>{legend}</legend><div className="seg wrap">{options.map(([v, label]) => <label key={v}><input type="radio" name={name} checked={value === v} onChange={() => onChange(v)} /><span>{label}</span></label>)}</div></fieldset>;
}

export default function Account() {
  const { user, setUser, logout } = useAuth(), { t, lang, setLang } = useLanguage(), { choice, setTheme } = useTheme();
  useTitle(t('navAccount'));
  const [asking, setAsking] = useState(false);
  const profile = useForm(async (b) => { setUser((await api('/account', { method: 'PUT', body: b })).user); return t('profileSaved'); });
  const password = useForm(async (b, form) => { await api('/account/password', { method: 'PUT', body: b }); form.reset(); return t('passwordSaved'); });
  const remove = useForm(async (b) => { await api('/account', { method: 'DELETE', body: b }); setUser(null); });
  return (
    <div className="narrow account">
      <h1>{t('accountTitle')}</h1>
      <section className="panel setup"><h2>{t('display')}</h2>
        <Choice legend={t('theme')} name="theme" value={choice} onChange={setTheme} options={[['system', t('themeSystem')], ['light', t('themeLight')], ['dark', t('themeDark')]]} />
        <Choice legend={t('language')} name="lang" value={lang} onChange={setLang} options={[['bn', 'বাংলা'], ['en', 'English']]} />
        <p className="fine">{t('languageNote')}</p></section>
      <form className="panel form" onSubmit={profile.onSubmit}><h2>{t('profile')}</h2>
        <label>{t('name')}<input name="name" required minLength={2} maxLength={60} defaultValue={user.name} autoComplete="name" /></label>
        <p className="fine">{t('email')}: {user.email}</p>{profile.note}
        <button className="btn" disabled={profile.busy}>{t('save')}</button></form>
      <form className="panel form" onSubmit={password.onSubmit}><h2>{t('changePassword')}</h2>
        <PasswordField label={t('currentPassword')} name="current" autoComplete="current-password" />
        <PasswordField label={t('newPassword')} name="password" minLength={8} autoComplete="new-password" hint={t('passwordHint')} />{password.note}
        <button className="btn" disabled={password.busy}>{t('changePassword')}</button></form>
      <div className="actions"><button className="btn ghost" onClick={logout}>{t('logout')}</button><button className="link danger" onClick={() => setAsking(true)}>{t('deleteAccount')}</button></div>
      {asking && <Dialog title={t('deleteTitle')} onClose={() => setAsking(false)}><p>{t('deleteText')}</p>
        <form className="form" onSubmit={remove.onSubmit}><PasswordField label={t('deleteConfirm')} name="password" autoComplete="current-password" />{remove.note}
          <div className="actions"><button className="btn red" disabled={remove.busy}>{t('deleteYes')}</button><button type="button" className="btn ghost" onClick={() => setAsking(false)}>{t('keep')}</button></div></form></Dialog>}
    </div>
  );
}
