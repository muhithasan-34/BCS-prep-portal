import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, useApi } from '../lib/api.js';
import { LETTERS } from '../lib/format.js';
import { useLanguage } from '../lib/language.jsx';
import { QuestionTags } from '../components/PracticeQuestion.jsx';
import { REASONS } from '../components/ReportButton.jsx';
import { Dialog, Empty, View, useTitle } from '../components/ui.jsx';

function TopicSelect({ subjects, any, ...p }) {
  const { t, pick } = useLanguage();
  return <select {...p}><option value="" disabled={!any}>{t(any ? 'anyTopic' : 'chooseTopic')}</option>{subjects.map((s) => <optgroup key={s.id} label={pick(s, 'name')}>{s.topics.map((x) => <option key={x.id} value={x.slug}>{pick(x, 'name')}</option>)}</optgroup>)}</select>;
}

function Editor({ q, subjects, onClose, onSaved }) {
  const { t, letters } = useLanguage();
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  const save = async (e) => {
    e.preventDefault(); setBusy(true); setError('');
    const f = new FormData(e.currentTarget);
    const body = { topic: f.get('topic'), text: f.get('text'), options: LETTERS.map((_, i) => f.get(`o${i}`)), answer: f.get('answer'), explanation: f.get('explanation'), bcsNo: f.get('bcsNo') };
    try { await api(q.id ? `/admin/questions/${q.id}` : '/admin/questions', { method: q.id ? 'PUT' : 'POST', body }); onSaved(t(q.id ? 'questionUpdated' : 'questionAdded')); }
    catch (err) { setError(err.message); setBusy(false); }
  };
  return (
    <Dialog title={t(q.id ? 'editQuestion' : 'newQuestion')} onClose={onClose}>
      <form className="editor" onSubmit={save}>
        <div className="row"><label>{t('topic')}<TopicSelect subjects={subjects} name="topic" defaultValue={q.topic?.slug || ''} required /></label><label>{t('whichBcs')}<input name="bcsNo" inputMode="numeric" defaultValue={q.bcsNo || ''} placeholder={t('whichBcsHint')} /></label></div>
        <label>{t('question')}<textarea name="text" required rows={2} defaultValue={q.text} /></label>
        <fieldset><legend>{t('optionsLegend')}</legend>{LETTERS.map((l, i) => <div className="opt-edit" key={l}><label className="option"><input type="radio" name="answer" value={l} required defaultChecked={q.answerIndex === i} /><span className="bubble">{letters[i]}</span><span className="sr">{t('rightIs', { l: letters[i] })}</span></label><input name={`o${i}`} required defaultValue={q.options?.[i]} aria-label={t('optionN', { l: letters[i] })} /></div>)}</fieldset>
        <label>{t('explanationLabel')}<textarea name="explanation" required rows={3} defaultValue={q.explanation} /></label>
        {error && <p className="field-error" role="alert">{error}</p>}
        <div className="actions"><button className="btn" disabled={busy}>{t('save')}</button><button type="button" className="btn ghost" onClick={onClose}>{t('cancel')}</button></div>
      </form></Dialog>
  );
}

function Importer() {
  const { t } = useLanguage();
  const [state, setState] = useState(null), [busy, setBusy] = useState(false);
  const pickFile = async (e) => {
    const file = e.target.files[0]; e.target.value = '';
    if (!file) return;
    setBusy(true); setState(null);
    try { setState(await api('/admin/import', { method: 'POST', body: { csv: await file.text() } })); } catch (err) { setState({ error: err.message }); }
    setBusy(false);
  };
  return (
    <section className="panel"><p>{t('importText')}</p>
      <div className="actions"><a className="btn ghost" href="/api/admin/template" download>{t('template')}</a><label className={`btn file${busy ? ' busy' : ''}`}>{t(busy ? 'importing' : 'pickCsv')}<input type="file" accept=".csv,text/csv" onChange={pickFile} disabled={busy} /></label></div>
      {state && <div className={`notice${state.error || state.failed ? ' bad' : ' good'}`} role="status">{state.error ? <p>{state.error}</p> : <><p>{t('importResult', { a: state.added, d: state.duplicates, f: state.failed })}</p>{state.errors.length > 0 && <ul>{state.errors.map((x) => <li key={x.line}>{t('importLine', { n: x.line, m: x.message })}</li>)}</ul>}</>}</div>}
    </section>
  );
}

function QuestionLine({ q }) {
  const { t, pick, letters } = useLanguage();
  return <><strong>{q.text}</strong><QuestionTags q={q} /><small>{t('answerIs', { topic: pick(q.topic, 'name'), l: letters[q.answerIndex], a: q.options[q.answerIndex] })}</small></>;
}

function Bank({ subjects, edit, reload }) {
  const { t } = useLanguage();
  const [f, setF] = useState({ topic: '', q: '', source: '', page: 1 }), [remove, setRemove] = useState(null), [error, setError] = useState('');
  const list = useApi(`/admin/questions?${new URLSearchParams({ ...f, v: reload })}`);
  const change = (x) => setF({ ...f, page: 1, ...x });
  const del = async () => { try { await api(`/admin/questions/${remove.id}`, { method: 'DELETE' }); setError(''); } catch (e) { setError(e.message); } setRemove(null); list.reload(); };
  return (
    <>
      <div className="admin-filters"><TopicSelect subjects={subjects} any value={f.topic} onChange={(e) => change({ topic: e.target.value })} aria-label={t('topic')} />
        <select value={f.source} onChange={(e) => change({ source: e.target.value })} aria-label={t('source')}><option value="">{t('anySource')}</option><option value="previous">{t('sourcePast')}</option><option value="practice">{t('sourcePractice')}</option></select>
        <input type="search" value={f.q} onChange={(e) => change({ q: e.target.value })} placeholder={t('searchQuestion')} aria-label={t('searchQuestion')} /></div>
      {error && <p className="field-error" role="alert">{error}</p>}
      <View q={list}>{({ questions, total, page, pages }) => <>
        <p>{t('totalQuestions', { n: total })}</p>
        <ul className="routine">{questions.map((q) => <li key={q.id}><span className="exam-title"><QuestionLine q={q} /></span>
          <span className="exam-act row-btns"><button className="btn ghost small" onClick={() => edit(q)}>{t('edit')}</button><button className="link danger" onClick={() => setRemove(q)}>{t('remove')}</button></span></li>)}</ul>
        <div className="actions between"><button className="btn ghost small" disabled={page === 1} onClick={() => setF({ ...f, page: page - 1 })}>{t('prevPage')}</button><span>{t('page', { a: page, b: pages })}</span><button className="btn ghost small" disabled={page === pages} onClick={() => setF({ ...f, page: page + 1 })}>{t('nextPage')}</button></div></>}</View>
      {remove && <Dialog title={t('removeTitle')} onClose={() => setRemove(null)}><p>{remove.text}</p><p>{t('removeText')}</p><div className="actions"><button className="btn red" onClick={del}>{t('remove')}</button><button className="btn ghost" onClick={() => setRemove(null)}>{t('keep')}</button></div></Dialog>}
    </>
  );
}

function Reports({ q, edit }) {
  const { t, dateTime } = useLanguage();
  const [error, setError] = useState('');
  const resolve = async (id) => { try { await api(`/admin/reports/${id}`, { method: 'PUT' }); setError(''); } catch (e) { setError(e.message); } q.reload(); };
  return <View q={q}>{({ reports }) => (reports.length ? <>
    {error && <p className="field-error" role="alert">{error}</p>}
    <ul className="routine">{reports.map((r) => <li key={r.id}><span className="exam-title"><b className="reason">{t(REASONS[r.reason])}</b>{r.note && <q>{r.note}</q>}<QuestionLine q={r.question} /><small>{r.by}, {dateTime(r.createdAt)}</small></span>
      <span className="exam-act row-btns"><button className="btn ghost small" onClick={() => edit(r.question)}>{t('edit')}</button><button className="btn small" onClick={() => resolve(r.id)}>{t('resolve')}</button></span></li>)}</ul></>
    : <Empty title={t('noReports')}><p>{t('noReportsText')}</p></Empty>)}</View>;
}

export default function Admin() {
  const { t } = useLanguage();
  useTitle(t('navAdmin'));
  const [params, setParams] = useSearchParams(), tab = params.get('tab') || 'questions';
  const syllabus = useApi('/syllabus'), reports = useApi('/admin/reports');
  const [edit, setEdit] = useState(null), [msg, setMsg] = useState(''), [version, setVersion] = useState(0);
  const open = (q) => { setMsg(''); setEdit(q); };
  const saved = (m) => { setEdit(null); setMsg(m); setVersion(version + 1); reports.reload(); };
  return (
    <View q={syllabus}>{({ subjects }) => (
      <>
        <div className="page-head"><h1>{t('navAdmin')}</h1><button className="btn" onClick={() => open({})}>{t('newQuestion')}</button></div>
        <div className="tabs" role="tablist">{[['questions', t('adminQuestions')], ['reports', t('adminReports', { n: reports.data?.reports.length ?? 0 })], ['import', t('adminImport')]].map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setParams({ tab: k }, { replace: true })}>{l}</button>)}</div>
        {msg && <div className="notice good" role="status"><p>{msg}</p></div>}
        {tab === 'questions' && <Bank subjects={subjects} edit={open} reload={version} />}
        {tab === 'reports' && <Reports q={reports} edit={open} />}
        {tab === 'import' && <Importer />}
        {edit && <Editor q={edit} subjects={subjects} onClose={() => setEdit(null)} onSaved={saved} />}
      </>)}</View>
  );
}
