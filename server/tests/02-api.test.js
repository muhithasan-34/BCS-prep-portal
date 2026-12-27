// Runs against a throwaway database: TEST_MONGODB_URI if set, otherwise a temporary local MongoDB.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import mongoose from 'mongoose';
import request from 'supertest';
import { DATA_DIR } from '../config/env.js';
import { connectDb } from '../config/db.js';
import { createApp } from '../app.js';
import { seed } from '../seed/seed.js';
import { Attempt, DailyExam, Meta, Question, QuestionStat, Report, User } from '../models/index.js';
import { addDays, dateKey, dayNumber, endOfDay, isFriday, streak } from '../services/dates.js';
import { ensureExams } from '../services/dailyExams.js';
import { splitByMarks } from '../services/questionPicker.js';
import { grade } from '../services/grading.js';

let app, mem, admin, rahim, karim, syllabus;
const agent = () => request.agent(app);
const join = async (name) => {
  const a = agent();
  const r = await a.post('/api/auth/register').send({ name, email: `${name}@example.com`, password: 'long-enough-1' });
  assert.equal(r.status, 201, r.text);
  return a;
};
const keyOf = async (ids) => new Map((await Question.find({ _id: { $in: ids } }).lean()).map((q) => [String(q._id), q.answerIndex]));
const topic = (slug) => syllabus.flatMap((s) => s.topics).find((t) => t.slug === slug);

before(async () => {
  let uri = process.env.TEST_MONGODB_URI;
  if (!uri) {
    const { MongoMemoryServer } = await import('mongodb-memory-server-core');
    mem = await MongoMemoryServer.create({ binary: { downloadDir: path.join(DATA_DIR, 'mongodb-binaries') } });
    uri = mem.getUri('bcs_prep_test');
  }
  assert.match(uri, /test/, 'tests erase their database, so its name must contain "test"');
  await connectDb(uri);
  await mongoose.connection.dropDatabase();
  await Promise.all(Object.values(mongoose.models).map((m) => m.syncIndexes()));
  await seed();
  app = createApp();
  admin = await join('admin'); rahim = await join('rahim'); karim = await join('karim');
  syllabus = (await rahim.get('/api/syllabus')).body.subjects;
});
after(async () => { await mongoose.connection.dropDatabase(); await mongoose.disconnect(); await mem?.stop(); });

test('seeding twice adds nothing and keeps an admin edit', async () => {
  const q = await Question.findOne();
  await Question.updateOne({ _id: q._id }, { explanation: 'edited' });
  assert.equal((await seed()).added, 0);
  assert.equal((await Question.findById(q._id)).explanation, 'edited');
});

test('syllabus is public: 10 subjects, 200 marks, 30+ questions per topic', async () => {
  const r = await request(app).get('/api/syllabus');
  assert.equal(r.body.subjects.length, 10);
  assert.equal(r.body.subjects.reduce((n, s) => n + s.marks, 0), 200);
  assert.ok(r.body.subjects.every((s) => s.topics.every((t) => t.questions >= 30)));
});

test('registration and login validation', async () => {
  const post = (url, b) => request(app).post(url).send(b);
  assert.equal((await post('/api/auth/register', { name: 'x y', email: 'bad', password: 'long-enough-1' })).status, 400);
  assert.equal((await post('/api/auth/register', { name: 'x y', email: 'a@b.co', password: 'short' })).status, 400);
  assert.equal((await post('/api/auth/register', { name: 'x y', email: 'RAHIM@example.com', password: 'long-enough-1' })).status, 409);
  assert.equal((await post('/api/auth/login', { email: 'rahim@example.com', password: 'wrong-pass' })).status, 401);
  assert.equal((await post('/api/auth/login', { email: { $gt: '' }, password: { $gt: '' } })).status, 401);
  const ok = await post('/api/auth/login', { email: ' Rahim@Example.com ', password: 'long-enough-1' });
  assert.equal(ok.status, 200);
  assert.match(ok.headers['set-cookie'][0], /HttpOnly/i);
  assert.ok(!JSON.stringify(ok.body).includes('passwordHash'));
});

test('private routes need login; admin routes need the admin role', async () => {
  for (const u of ['/api/auth/me', '/api/progress', '/api/exams', '/api/topics/physics']) assert.equal((await request(app).get(u)).status, 401, u);
  assert.equal((await rahim.get('/api/admin/questions')).status, 403);
  assert.equal((await admin.get('/api/admin/questions')).status, 200);
  assert.equal((await request(app).get('/api/nope')).status, 401);
  assert.equal((await rahim.get('/api/nope')).status, 404);
});

test('question bank hides the key; check marks right and wrong against the database', async () => {
  const list = await rahim.get('/api/topics/physics/questions');
  assert.ok(list.body.questions.length >= 30);
  assert.ok(!/answerIndex|explanation/.test(list.text));
  const q = list.body.questions[0], key = (await keyOf([q.id])).get(q.id);
  const right = await rahim.post(`/api/questions/${q.id}/check`).send({ selected: key });
  assert.equal(right.body.correct, true); assert.ok(right.body.explanation);
  const wrong = await rahim.post(`/api/questions/${q.id}/check`).send({ selected: (key + 1) % 4 });
  assert.equal(wrong.body.correct, false); assert.equal(wrong.body.answerIndex, key);
  const peek = await rahim.post(`/api/questions/${list.body.questions[1].id}/check`).send({ selected: null });
  assert.equal(peek.body.correct, null);
  assert.equal(await QuestionStat.countDocuments({ question: list.body.questions[1].id }), 0);
  for (const selected of [4, -1, 1.5, '1', undefined]) assert.equal((await rahim.post(`/api/questions/${q.id}/check`).send({ selected })).status, 400);
  assert.equal((await rahim.post('/api/questions/xyz/check').send({ selected: 0 })).status, 404);
});

test('quiz: key hidden while running, answers survive a reload, grading with negative marks', async () => {
  const { body: { id } } = await rahim.post('/api/attempts').send({ kind: 'topic', topicId: topic('algebra').id, count: 10, negative: true });
  const open = await rahim.get(`/api/attempts/${id}`);
  assert.equal(open.body.attempt.items.length, 10);
  assert.ok(!/answerIndex|explanation/.test(open.text));
  const ids = open.body.attempt.items.map((i) => i.id), key = await keyOf(ids);
  const answers = Object.fromEntries(ids.slice(0, 6).map((q, i) => [q, i < 4 ? key.get(q) : (key.get(q) + 1) % 4]));
  assert.equal((await rahim.put(`/api/attempts/${id}/answers`).send({ answers })).status, 200);
  assert.equal((await rahim.get(`/api/attempts/${id}`)).body.attempt.items.filter((i) => i.selected !== null).length, 6);
  const [a, b] = await Promise.all([rahim.post(`/api/attempts/${id}/submit`).send({}), rahim.post(`/api/attempts/${id}/submit`).send({})]);
  for (const r of [a, b]) {
    const { right, wrong, skipped, score, percent } = r.body.attempt;
    assert.deepEqual({ right, wrong, skipped, score, percent }, { right: 4, wrong: 2, skipped: 4, score: 3, percent: 30 });
  }
  assert.equal((await QuestionStat.findOne({ question: ids[0] })).right, 1, 'double submit counted once');
  assert.equal((await rahim.put(`/api/attempts/${id}/answers`).send({ answers })).status, 409);
});

test('a quiz never repeats a question or tests one fact twice when the topic has enough', async () => {
  const { body: { id } } = await karim.post('/api/attempts').send({ kind: 'topic', topicId: topic('writers-works').id, count: 10 });
  const ids = (await Attempt.findById(id)).items.map((i) => i.question);
  const facts = (await Question.find({ _id: { $in: ids } })).map((q) => q.factKey);
  assert.equal(new Set(facts).size, 10);
});

test('question bank: a fact and its reverse are never neighbours when distinct facts remain', async () => {
  const { questions } = (await karim.get('/api/topics/constitution/questions')).body;
  const facts = new Map((await Question.find({ _id: { $in: questions.map((q) => q.id) } })).map((q) => [q.id, q.factKey]));
  const order = questions.map((q) => facts.get(q.id)), distinct = new Set(order).size;
  assert.equal(new Set(order.slice(0, distinct)).size, distinct);
});

test('another candidate cannot open, save or submit my quiz', async () => {
  const { body: { id } } = await rahim.post('/api/attempts').send({ kind: 'subject', subjectId: syllabus[0].id, count: 20 });
  assert.equal((await karim.get(`/api/attempts/${id}`)).status, 404);
  assert.equal((await karim.put(`/api/attempts/${id}/answers`).send({ answers: {} })).status, 404);
  assert.equal((await karim.post(`/api/attempts/${id}/submit`).send({})).status, 404);
});

test('answers sent after time runs out are ignored; saved ones are graded', async () => {
  const { body: { id } } = await rahim.post('/api/attempts').send({ kind: 'topic', topicId: topic('chemistry').id, count: 10 });
  const ids = (await Attempt.findById(id)).items.map((i) => String(i.question)), key = await keyOf(ids);
  await rahim.put(`/api/attempts/${id}/answers`).send({ answers: { [ids[0]]: key.get(ids[0]) } });
  await Attempt.updateOne({ _id: id }, { expiresAt: new Date(Date.now() - 60e3) });
  const r = await rahim.post(`/api/attempts/${id}/submit`).send({ answers: Object.fromEntries(key) });
  assert.equal(r.body.attempt.right, 1); assert.equal(r.body.attempt.skipped, 9);
});

test('mistake notebook, review quiz and bookmarks', async () => {
  const a = await rahim.get('/api/notebook?type=mistakes');
  assert.ok(a.body.questions.length >= 2);
  const { body } = await rahim.post('/api/attempts').send({ kind: 'review', count: 10 });
  assert.equal((await rahim.get(`/api/attempts/${body.id}`)).status, 200);
  assert.equal((await karim.post('/api/attempts').send({ kind: 'review' })).status, 400);
  const id = a.body.questions[0].id;
  await rahim.put(`/api/questions/${id}/bookmark`).send({ bookmarked: true });
  assert.equal((await rahim.get('/api/notebook?type=bookmarks')).body.questions.length, 1);
  await rahim.put(`/api/questions/${id}/bookmark`).send({ bookmarked: false });
  assert.equal((await rahim.get('/api/notebook?type=bookmarks')).body.questions.length, 0);
});

test('daily exam: schedule, one ranked attempt, future locked, leaderboard order', async () => {
  const { body } = await rahim.get('/api/exams');
  assert.equal(body.exams.length, 22);
  const today = body.exams.find((e) => e.state === 'today'), next = body.exams.find((e) => e.state === 'upcoming'), past = body.exams.find((e) => e.state === 'past');
  assert.equal(today.dateKey, dateKey());
  assert.equal((await rahim.post('/api/attempts').send({ kind: 'daily', dailyExamId: next.id })).status, 403);
  const sit = async (who, wrong) => {
    const [x, y] = await Promise.all([1, 2].map(() => who.post('/api/attempts').send({ kind: 'daily', dailyExamId: today.id })));
    assert.equal(x.body.id, y.body.id, 'a double click opens one paper');
    const ids = (await Attempt.findById(x.body.id)).items.map((i) => String(i.question)), key = await keyOf(ids);
    const answers = Object.fromEntries(ids.map((q, i) => [q, i < wrong ? (key.get(q) + 1) % 4 : key.get(q)]));
    return who.post(`/api/attempts/${x.body.id}/submit`).send({ answers });
  };
  await sit(rahim, 3); await sit(karim, 1);
  assert.equal((await rahim.post('/api/attempts').send({ kind: 'daily', dailyExamId: today.id })).status, 409);
  const board = (await rahim.get(`/api/exams/${today.id}/leaderboard`)).body;
  assert.deepEqual(board.rows.map((r) => r.name), ['karim', 'rahim']);
  assert.equal(board.myRank, 2);
  assert.ok(!JSON.stringify(board).includes('@example.com'));
  const late = await rahim.post('/api/attempts').send({ kind: 'daily', dailyExamId: past.id });
  assert.equal(late.status, 201);
  assert.equal((await Attempt.findById(late.body.id)).ranked, false);
});

test('daily rotation covers every topic; Friday paper follows the official marks', async () => {
  const exams = await ensureExams('2027-01-01', '2027-02-05');
  const seen = new Set(exams.flatMap((e) => e.topics.map(String)));
  assert.equal(seen.size, 44);
  assert.equal(await DailyExam.countDocuments({ dateKey: '2027-01-01' }), 1);
  for (const e of exams) {
    assert.equal(e.questions.length, isFriday(e.dateKey) ? 50 : 30, e.dateKey);
    assert.equal(new Set(e.questions.map(String)).size, e.questions.length);
  }
  assert.deepEqual(splitByMarks([30, 30, 25, 25, 10, 15, 15, 20, 15, 15], 200), [30, 30, 25, 25, 10, 15, 15, 20, 15, 15]);
  assert.equal(splitByMarks([30, 30, 25, 25, 10, 15, 15, 20, 15, 15], 50).reduce((a, b) => a + b), 50);
});

test('progress adds up and is private to each candidate', async () => {
  await rahim.put('/api/topics/algebra/studied').send({ studied: true });
  const p = (await rahim.get('/api/progress')).body;
  assert.equal(p.totals.studied, 1); assert.equal(p.totals.topics, 44); assert.equal(p.totals.streak, 1); assert.equal(p.totals.dailyExams, 1);
  assert.equal(p.totals.seen, await QuestionStat.countDocuments({ user: (await User.findOne({ email: 'rahim@example.com' }))._id, lastCorrect: { $ne: null } }));
  assert.ok(p.recent.length >= 3);
  assert.equal((await admin.get('/api/progress')).body.totals.seen, 0);
});

test('admin: create, edit, hide, and CSV import with row errors', async () => {
  const body = { topic: 'physics', text: 'পরীক্ষামূলক প্রশ্ন?', options: ['ক', 'খ', 'গ', 'ঘ'], answer: 'গ', explanation: 'ব্যাখ্যা', bcsNo: '৪৩' };
  const made = await admin.post('/api/admin/questions').send(body);
  assert.equal(made.status, 201); assert.equal(made.body.question.answerIndex, 2); assert.equal(made.body.question.bcsNo, 43);
  assert.equal((await rahim.get('/api/topics/physics/questions')).body.questions.findIndex((q) => !q.bcsNo) > (await rahim.get('/api/topics/physics/questions')).body.questions.findLastIndex((q) => q.bcsNo), true, 'past-paper questions come first');
  assert.equal((await admin.put(`/api/admin/questions/${made.body.question.id}`).send({ ...body, answer: 'b' })).body.question.answerIndex, 1);
  assert.equal((await admin.post('/api/admin/questions').send({ ...body, options: ['ক', 'ক', 'গ', 'ঘ'] })).status, 400);
  assert.equal((await admin.delete(`/api/admin/questions/${made.body.question.id}`)).status, 200);
  assert.ok(!(await rahim.get('/api/topics/physics/questions')).body.questions.some((q) => q.text === body.text));
  const csv = '\uFEFFtopic,bcs_no,question,option_a,option_b,option_c,option_d,answer,explanation\n'
    + 'physics,45,"এক, দুই?",১,২,৩,৪,খ,কারণ\nphysics,45,"এক, দুই?",১,২,৩,৪,খ,কারণ\nnope,45,q,1,2,3,4,a,e\nphysics,,q2,1,2,3,4,z,e\n';
  const r = (await admin.post('/api/admin/import').send({ csv })).body;
  assert.deepEqual([r.added, r.duplicates, r.failed], [1, 1, 2]);
  assert.equal(r.errors[0].line, 4);
  assert.equal((await admin.post('/api/admin/import').send({ csv: 'a,b\n1,2' })).status, 400);
  const t = await admin.get('/api/admin/template');
  assert.equal((await admin.post('/api/admin/import').send({ csv: t.text })).body.added, 1, 'the template itself imports');
});

test('a change in the built-in content updates past questions but not ones an admin edited', async () => {
  const [a, b] = await Question.find({ bcsNo: 44, active: true, seedKey: /^bcs/ }).limit(2);
  const original = a.explanation;
  await Question.updateOne({ _id: a._id }, { explanation: 'old text' });
  const body = { topic: 'physics', text: b.text, options: b.options, answer: 'abcd'[b.answerIndex], explanation: 'admin text', bcsNo: 44 };
  assert.equal((await admin.put(`/api/admin/questions/${b._id}`).send(body)).status, 200);
  await Meta.updateOne({ _id: 'content' }, { value: 'older version' });
  assert.equal((await seed()).added, 0);
  assert.equal((await Question.findById(a._id)).explanation, original);
  assert.equal((await Question.findById(b._id)).explanation, 'admin text');
});

test('exam questions that left the content are hidden, unless an admin edited them', async () => {
  const base = (await Question.findOne({ bcsNo: 30 }).lean()), { _id, ...rest } = base;
  await Question.create([{ ...rest, seedKey: 'bcs|30|1' }, { ...rest, seedKey: 'bcs|30|2', edited: true }]);
  await Meta.updateOne({ _id: 'content' }, { value: 'older version' });
  await seed();
  assert.equal((await Question.findOne({ seedKey: 'bcs|30|1' })).active, false);
  assert.equal((await Question.findOne({ seedKey: 'bcs|30|2' })).active, true);
  assert.equal((await Question.findById(_id)).active, true);
  await Question.deleteMany({ seedKey: /^bcs\|30\|/ });
});

test('past papers: list, reader without the key, timed paper in exam order, best score', async () => {
  const { papers } = (await karim.get('/api/papers')).body;
  assert.ok(papers.length >= 15); assert.equal(papers[0].no, 46); assert.equal(papers[0].year, 2024);
  const p45 = papers.find((p) => p.no === 45);
  const paper = await karim.get('/api/papers/45');
  assert.equal(paper.body.questions.length, p45.total);
  assert.ok(!/answerIndex|explanation/.test(paper.text));
  assert.equal(paper.body.subjects.reduce((n, s) => n + s.count, 0), p45.total);
  for (const bad of ['99', 'abc', '0']) assert.equal((await karim.get(`/api/papers/${bad}`)).status, 404);
  const first = await karim.post('/api/attempts').send({ kind: 'paper', bcsNo: 45 }), again = await karim.post('/api/attempts').send({ kind: 'paper', bcsNo: 45 });
  assert.equal(first.status, 201); assert.equal(again.body.id, first.body.id, 'an open paper is resumed');
  const a = (await karim.get(`/api/attempts/${first.body.id}`)).body.attempt;
  assert.equal(a.negativeMark, 0.5); assert.deepEqual(a.items.map((i) => i.id), paper.body.questions.map((q) => q.id));
  const key = await keyOf(a.items.map((i) => i.id));
  await karim.post(`/api/attempts/${a.id}/submit`).send({ answers: Object.fromEntries(key) });
  assert.deepEqual((await karim.get('/api/papers')).body.papers.find((p) => p.no === 45).best, { score: a.total, total: a.total });
  assert.equal((await karim.post('/api/attempts').send({ kind: 'paper', bcsNo: 99 })).status, 404);
});

test('model test: 200 different questions in the official distribution, mostly from real exams', async () => {
  const { body } = await rahim.post('/api/attempts').send({ kind: 'mock', count: 200 });
  const a = (await rahim.get(`/api/attempts/${body.id}`)).body.attempt;
  assert.equal(a.total, 200); assert.equal(new Set(a.items.map((i) => i.id)).size, 200);
  assert.equal(new Date(a.expiresAt) - new Date(a.startedAt), 120 * 60e3);
  assert.ok(a.items.filter((i) => i.bcsNo).length >= 180);
  const done = (await rahim.post(`/api/attempts/${body.id}/submit`).send({})).body.attempt, by = {};
  for (const i of done.items) by[i.topic.subject.slug] = (by[i.topic.subject.slug] || 0) + 1;
  assert.deepEqual(by, Object.fromEntries(syllabus.map((s) => [s.slug, s.marks])));
});

test('quiz source: past questions only when asked; otherwise they come first', async () => {
  for (const source of ['previous', 'mixed']) {
    const { body } = await admin.post('/api/attempts').send({ kind: 'topic', topicId: topic('modern-literature').id, count: 30, source });
    const a = (await admin.get(`/api/attempts/${body.id}`)).body.attempt;
    assert.ok(a.items.length === 30 && a.items.every((i) => i.bcsNo), source);
  }
});

test('coming daily exams built by an older version are rebuilt unless someone sat them', async () => {
  const key = addDays(dateKey(), 3), old = await DailyExam.findOneAndUpdate({ dateKey: key }, { $set: { version: 1 } });
  await rahim.get('/api/exams');
  const now = await DailyExam.findOne({ dateKey: key });
  assert.notEqual(String(now._id), String(old._id)); assert.equal(now.version, 2); assert.ok(now.titleEn);
});

test('messages follow the language of the page', async () => {
  const ask = (l) => request(app).post('/api/auth/login').set('Accept-Language', l).send({ email: 'x@y.zz', password: 'nope' });
  assert.equal((await ask('en')).body.error, 'The email or password is not correct');
  assert.match((await ask('bn')).body.error, /মেলেনি/);
});

test('reports: a candidate reports, the admin sees and resolves it', async () => {
  const { questions } = (await rahim.get('/api/topics/biology/questions')).body, id = questions[0].id;
  assert.equal((await rahim.post(`/api/questions/${id}/report`).send({ reason: 'nonsense' })).status, 400);
  for (const note of ['first', 'second']) assert.equal((await rahim.post(`/api/questions/${id}/report`).send({ reason: 'answer', note })).status, 201);
  assert.equal((await rahim.get('/api/admin/reports')).status, 403);
  const { reports } = (await admin.get('/api/admin/reports')).body;
  assert.equal(reports.length, 1); assert.equal(reports[0].note, 'second'); assert.equal(reports[0].by, 'rahim');
  assert.equal((await admin.put(`/api/admin/reports/${reports[0].id}`)).status, 200);
  assert.equal((await admin.get('/api/admin/reports')).body.reports.length, 0);
});

test('account: rename, change password (logs out other devices), delete', async () => {
  const phone = await join('nadia'), laptop = agent();
  await laptop.post('/api/auth/login').send({ email: 'nadia@example.com', password: 'long-enough-1' });
  assert.equal((await phone.put('/api/account').send({ name: 'Nadia Islam' })).body.user.name, 'Nadia Islam');
  assert.equal((await phone.put('/api/account').send({ name: 'x' })).status, 400);
  assert.equal((await phone.put('/api/account/password').send({ current: 'wrong', password: 'another-one-2' })).status, 400);
  assert.equal((await phone.put('/api/account/password').send({ current: 'long-enough-1', password: 'short' })).status, 400);
  assert.equal((await phone.put('/api/account/password').send({ current: 'long-enough-1', password: 'another-one-2' })).status, 200);
  assert.equal((await laptop.get('/api/auth/me')).status, 401);
  assert.equal((await phone.get('/api/auth/me')).status, 200);
  assert.equal((await phone.delete('/api/account').send({ password: 'long-enough-1' })).status, 400);
  const id = (await User.findOne({ email: 'nadia@example.com' }))._id;
  await phone.post('/api/attempts').send({ kind: 'topic', topicId: topic('physics').id });
  assert.equal((await phone.delete('/api/account').send({ password: 'another-one-2' })).status, 200);
  assert.equal((await phone.get('/api/auth/me')).status, 401);
  assert.equal(await User.countDocuments({ _id: id }) + await Attempt.countDocuments({ user: id }) + await Report.countDocuments({ user: id }), 0);
  assert.equal((await admin.delete('/api/account').send({ password: 'long-enough-1' })).status, 409, 'the only admin cannot leave');
});

test('health check answers without login', async () => { assert.deepEqual((await request(app).get('/api/health')).body, { ok: true }); });

test('pure helpers: grading floor, streak, Dhaka midnight', () => {
  const g = grade([{ question: 'a', selected: 1 }, { question: 'b', selected: 1 }], new Map([['a', 0], ['b', 0]]), 0.5);
  assert.deepEqual([g.score, g.percent], [-1, 0]);
  assert.equal(streak(['2026-12-25', '2026-12-26'], '2026-12-27'), 2);
  assert.equal(streak(['2026-12-24'], '2026-12-27'), 0);
  assert.equal(dateKey(Date.parse('2026-12-26T18:00:00Z')), '2026-12-27');
  assert.equal(dateKey(Date.parse('2026-12-26T17:59:59Z')), '2026-12-26');
  assert.equal(+endOfDay('2026-12-26'), Date.parse('2026-12-26T18:00:00Z'));
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(dayNumber('1970-01-02'), 1); assert.ok(isFriday('1970-01-02') && isFriday('2027-01-01'));
});

test('login limits: per visitor behind Vercel, and per account from any address', async () => {
  process.env.BEHIND_VERCEL = '1';
  try {
    const fresh = createApp();
    const tryLogin = (ip, email) => request(fresh).post('/api/auth/login').set('x-vercel-forwarded-for', ip).send({ email, password: 'wrong-password' });
    const { status } = await tryLogin('203.0.113.1', 'someone@example.com');
    assert.equal(status, 401);
    for (let i = 0; i < 29; i++) await tryLogin('203.0.113.1', `n${i}@example.com`);
    assert.equal((await tryLogin('203.0.113.1', 'last@example.com')).status, 429, 'one visitor is stopped');
    assert.equal((await tryLogin('203.0.113.2', 'last@example.com')).status, 401, 'other visitors are not');
    for (let i = 0; i < 50; i++) await tryLogin(`198.51.100.${i}`, 'target@example.com');
    assert.equal((await tryLogin('198.51.100.200', 'target@example.com')).status, 429, 'one account is protected');
  } finally { delete process.env.BEHIND_VERCEL; }
});
