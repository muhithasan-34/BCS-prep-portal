import test from 'node:test';
import assert from 'node:assert/strict';
import { loadSyllabus } from '../seed/parse.js';
import { PAPER_YEARS } from '../seed/papers.js';
import { strings } from '../../client/src/locales.js';
import { messages } from '../config/messages.js';

const subjects = loadSyllabus();
const topics = subjects.flatMap((s) => s.topics);

test('syllabus has 10 subjects worth 200 marks', () => {
  assert.equal(subjects.length, 10);
  assert.equal(subjects.reduce((t, s) => t + s.marks, 0), 200);
});
test('topic slugs are unique and every topic has guidance and at least 30 questions', () => {
  assert.equal(new Set(topics.map((t) => t.slug)).size, topics.length);
  const thin = topics.filter((t) => t.questions.length < 30).map((t) => `${t.slug}:${t.questions.length}`);
  assert.deepEqual(thin, []);
  for (const t of topics) assert.ok(t.guide && t.points.length >= 3 && t.syllabus, t.slug);
});
test('every question has 4 different options, a valid key and an explanation', () => {
  const bad = [];
  for (const t of topics) for (const q of [...t.questions, ...t.past]) {
    if (q.options.length !== 4 || new Set(q.options).size !== 4 || !(q.answerIndex >= 0) || !q.explanation || /undefined|NaN|\{[ka]\}/.test(JSON.stringify(q))) bad.push(`${t.slug}: ${q.text} ${JSON.stringify(q.options)}`);
  }
  assert.deepEqual(bad, []);
});
test('no duplicate question within a topic', () => {
  for (const t of topics) {
    const keys = [...t.questions, ...t.past].map((q) => q.seedKey);
    assert.deepEqual(keys.filter((k, i) => keys.indexOf(k) !== i), [], t.slug);
  }
});
test('same question text never has two different answers unless it is a pick-one prompt', () => {
  const by = new Map();
  for (const t of topics) for (const q of t.questions) {
    const a = q.options[q.answerIndex];
    if (/কোন বানানটি শুদ্ধ|কোন বাক্যটি শুদ্ধ|ভিন্নটি বের|Choose the correct|Find the misspelt/.test(q.text)) continue;
    if (by.has(q.text) && by.get(q.text) !== a) assert.fail(`${t.slug}: ${q.text} → ${a} / ${by.get(q.text)}`);
    by.set(q.text, a);
  }
});

const papers = topics.flatMap((t) => t.past);
test('past papers: at least 3,150 real questions, each with its exam, none twice in one exam', () => {
  assert.ok(papers.length >= 3150, String(papers.length));
  const seen = new Set();
  for (const q of papers) {
    assert.ok(q.bcsNo >= 10 && q.bcsNo <= 46 && q.paperQ >= 1, q.text);
    const key = `${q.bcsNo} ${q.text} ${q.options}`;
    assert.ok(!seen.has(key), `twice: ${key}`); seen.add(key);
  }
  for (const no of [45, 44, 43, 41, 40, 38]) { assert.ok(PAPER_YEARS[no]); assert.ok(papers.filter((q) => q.bcsNo === no).length >= 135, `${no}`); }
  for (const no of [35, 36, 37, 26]) assert.ok(papers.filter((q) => q.bcsNo === no).length >= 150, `${no}`);
  for (let no = 22; no <= 34; no++) assert.ok(PAPER_YEARS[no] && papers.filter((q) => q.bcsNo === no).length >= 80, `${no}`);
  const numbers = papers.map((q) => q.seedKey);
  assert.equal(new Set(numbers).size, numbers.length, 'a question number is used twice in one exam');
  assert.deepEqual(topics.filter((t) => t.past.length < 5).map((t) => t.slug), []);
});
test('practice questions never carry an exam number', () => {
  assert.ok(topics.every((t) => t.questions.every((q) => q.bcsNo === undefined)));
});
test('the English idioms topic holds no Bangla idioms', () => {
  const t = topics.find((x) => x.slug === 'idioms-phrases');
  const bangla = [...t.past, ...t.questions].filter((q) => /[\u0980-\u09ff]/.test(q.text) && q.options.every((o) => /[\u0980-\u09ff]/.test(o)));
  assert.deepEqual(bangla.map((q) => q.text).filter((x) => !/[A-Za-z]{3}/.test(x)), []);
});
test('job exam questions carry the name of their exam in both languages and never a BCS number', () => {
  const jobs = topics.flatMap((t) => t.questions.filter((q) => q.exam));
  assert.ok(jobs.length >= 200, String(jobs.length));
  for (const q of jobs) assert.ok(q.exam.bn && q.exam.en && q.bcsNo === undefined && q.seedKey.startsWith('job|'), q.text);
  assert.equal(new Set(jobs.map((q) => q.seedKey)).size, jobs.length);
});
test('every topic and subject has its English text', () => {
  for (const s of subjects) assert.ok(s.nameEn && s.shortEn);
  for (const t of topics) assert.ok(t.nameEn && t.syllabusEn && t.guideEn && t.pointsEn.length === t.points.length, t.slug);
});
test('interface and server messages exist in both languages with the same placeholders', () => {
  const marks = (t) => (t.match(/\{\w+\}/g) || []).sort().join();
  for (const [k, v] of [...Object.entries(strings), ...Object.entries(messages)]) {
    assert.equal(v.length, 2, k); assert.ok(v[0] && v[1], k); assert.equal(marks(v[0]), marks(v[1]), k);
  }
});
