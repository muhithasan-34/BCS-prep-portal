import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { generators, rng, shuffle } from './generators.js';
import { loadExtra, loadJobs, loadPapers } from './papers.js';

export const DATA = path.join(path.dirname(fileURLToPath(import.meta.url)), 'data');

// Marks follow the distribution BPSC published for the 50th BCS preliminary test (total 200).
export const SUBJECTS = [
  ['bangla', 'বাংলা ভাষা ও সাহিত্য', 'Bangla Language and Literature', 'বাংলা', 'Bangla', 30, '01-bangla.txt'],
  ['english', 'English Language and Literature', 'English Language and Literature', 'English', 'English', 30, '02-english.txt'],
  ['bangladesh', 'বাংলাদেশ বিষয়াবলি', 'Bangladesh Affairs', 'বাংলাদেশ', 'Bangladesh', 25, '03-bangladesh.txt'],
  ['international', 'আন্তর্জাতিক বিষয়াবলি', 'International Affairs', 'আন্তর্জাতিক', 'International', 25, '04-international.txt'],
  ['geography', 'ভূগোল, পরিবেশ ও দুর্যোগ ব্যবস্থাপনা', 'Geography, Environment and Disaster Management', 'ভূগোল', 'Geography', 10, '05-geography.txt'],
  ['science', 'সাধারণ বিজ্ঞান', 'General Science', 'বিজ্ঞান', 'Science', 15, '06-science.txt'],
  ['computer', 'কম্পিউটার ও তথ্যপ্রযুক্তি', 'Computer and Information Technology', 'কম্পিউটার', 'Computer', 15, '07-computer.txt'],
  ['math', 'গাণিতিক যুক্তি', 'Mathematical Reasoning', 'গণিত', 'Maths', 20, '08-math.txt'],
  ['mental', 'মানসিক দক্ষতা', 'Mental Ability', 'মানসিক', 'Mental', 15, '09-mental-verbal.txt'],
  ['ethics', 'নৈতিকতা, মূল্যবোধ ও সুশাসন', 'Ethics, Values and Good Governance', 'নৈতিকতা', 'Ethics', 15, '10-ethics.txt'],
].map(([slug, name, nameEn, short, shortEn, marks, file], order) => ({ slug, name, nameEn, short, shortEn, marks, file, order }));

export const cells = (line) => line.split('|').map((s) => s.trim());
const fill = (t, k, a) => t.replaceAll('{k}', k).replaceAll('{a}', a);

// A fact row becomes one question, plus a reversed one when the set defines a reverse template.
function expandSet(set, topic) {
  const out = [];
  const pick = (values, not, seed) => shuffle([...new Set(values)].filter((v) => v !== not), rng(seed)).slice(0, 3);
  for (const { k, a, note } of set.rows) {
    const explanation = [fill(set.expl, k, a), note].filter(Boolean).join(' ');
    const factKey = `${topic}:${k}`;
    out.push({ text: fill(set.q, k, a), correct: a, distractors: pick(set.rows.map((r) => r.a), a, `f${topic}${k}`), explanation, factKey });
    if (set.rev !== '-') {
      const others = set.rows.filter((r) => r.a !== a).map((r) => r.k);
      out.push({ text: fill(set.rev, k, a), correct: k, distractors: pick(others, k, `r${topic}${k}`), explanation, factKey });
    }
  }
  return out;
}

function finish(q, topic) {
  const options = shuffle([q.correct, ...q.distractors], rng(`${topic}|${q.text}|${q.correct}`));
  return {
    text: q.text, options, answerIndex: options.indexOf(q.correct), explanation: q.explanation,
    factKey: q.factKey || `${topic}:${q.text}:${q.correct}`,
    seedKey: `${topic}|${q.text}|${q.correct}`,
  };
}

export function parseFile(file) {
  const topics = [];
  let t, set, mode;
  const lines = fs.readFileSync(path.join(DATA, file), 'utf8').split(/\r?\n/);
  lines.forEach((raw, i) => {
    const line = raw.trim();
    const fail = (m) => { throw new Error(`${file}:${i + 1} ${m}: ${line}`); };
    if (!line) return;
    if (line.startsWith('@')) {
      const [, tag, rest] = line.match(/^@(\w+)\s*(.*)$/);
      if (tag === 'topic') {
        const [slug, name, syllabus] = cells(rest);
        t = { slug, name, syllabus, guide: '', points: [], raw: [], sets: [] };
        topics.push(t);
      } else if (tag === 'guide') t.guide = rest;
      else if (tag === 'point') t.points.push(rest);
      else if (tag === 'generate') t.raw.push(...generators[rest]());
      else if (tag === 'set') {
        const [q, rev, expl] = cells(rest);
        if (!expl) fail('set needs question | reverse | explanation');
        set = { q, rev, expl, rows: [] }; t.sets.push(set); mode = 'set';
      } else if (tag === 'mcq') mode = 'mcq';
      else fail('unknown tag');
      return;
    }
    const c = cells(line);
    if (mode === 'set') {
      if (c.length < 2 || !c[1]) fail('fact row needs key | answer');
      set.rows.push({ k: c[0], a: c[1], note: c[2] });
    } else {
      if (c.length !== 6) fail(`mcq row needs 6 cells, got ${c.length}`);
      t.raw.push({ text: c[0], correct: c[1], distractors: c.slice(2, 5), explanation: c[5] });
    }
  });
  return topics.map(({ raw, sets, ...topic }) => ({
    ...topic,
    questions: [...sets.flatMap((s) => expandSet(s, topic.slug)), ...raw].map((q) => finish(q, topic.slug)),
  }));
}

// English names and guidance: slug | name | syllabus | guide | point | point | point
const english = () => new Map(fs.readFileSync(path.join(DATA, 'topics-en.txt'), 'utf8').trim().split(/\r?\n/).map((line) => {
  const [slug, nameEn, syllabusEn, guideEn, ...pointsEn] = cells(line);
  return [slug, { nameEn, syllabusEn, guideEn, pointsEn }];
}));
// Same question = same wording and same right answer; prompts like "Choose the correct sentence" repeat on their own.
const keyOf = (q) => `${q.text}|${q.options[q.answerIndex]}`.replace(/[^\p{L}\p{M}\p{N}|]/gu, '').toLowerCase();

// The whole built-in content. topic.questions = practice, topic.past = real exam questions,
// topic.replaced = practice questions dropped because the same question exists from a real exam.
export function loadSyllabus() {
  const en = english(), past = loadPapers(), extra = loadExtra(), jobs = loadJobs();
  const slugs = new Set();
  const subjects = SUBJECTS.map((s) => ({
    ...s,
    topics: parseFile(s.file).map((t) => {
      slugs.add(t.slug);
      const mine = past.filter((q) => q.topic === t.slug).map(({ topic: _topic, ...q }) => q);
      const real = new Set(mine.map(keyOf));
      const all = [...t.questions, ...extra.filter((q) => q.topic === t.slug).map((q) => ({ ...finish(q, t.slug), asOf: q.asOf }))];
      // A question set twice is kept once: from a BCS paper first, then from the newest job exam, then practice.
      const own = [];
      for (const { topic: _topic, ...q } of jobs.filter((x) => x.topic === t.slug).reverse()) if (!real.has(keyOf(q))) { real.add(keyOf(q)); own.push(q); }
      const dropped = all.filter((q) => real.has(keyOf(q)));
      return { ...t, ...en.get(t.slug), past: mine, questions: [...own, ...all.filter((q) => !dropped.includes(q))], replaced: dropped.map((q) => q.seedKey) };
    }),
  }));
  const lost = [...past, ...extra, ...jobs].find((q) => !slugs.has(q.topic));
  if (lost) throw new Error(`Unknown topic "${lost.topic}" for: ${lost.text}`);
  return subjects;
}
