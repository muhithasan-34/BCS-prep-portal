import { Question, QuestionStat, Subject, Topic } from '../models/index.js';
import { shuffle } from '../seed/generators.js';

// Takes questions in order, skipping any that repeat a fact already used; repeats only fill a shortfall.
export function takeDistinct(pool, count) {
  const facts = new Set(), first = [], rest = [];
  for (const q of pool) {
    if (q.factKey && facts.has(q.factKey)) rest.push(q);
    else { facts.add(q.factKey); first.push(q); }
  }
  return [...first, ...rest].slice(0, count);
}

// Real exam questions come before practice ones; within each, new → last answered wrong → answered right.
async function ranked(userId, topicIds, source) {
  const filter = { topic: { $in: topicIds }, active: true, ...(source === 'previous' && { bcsNo: { $gt: 0 } }) };
  const [pool, stats] = await Promise.all([
    Question.find(filter).select('_id topic factKey bcsNo').lean(),
    QuestionStat.find({ user: userId, topic: { $in: topicIds } }).select('question lastCorrect').lean(),
  ]);
  const last = new Map(stats.map((s) => [String(s.question), s.lastCorrect]));
  const rank = (q) => { const v = last.get(String(q._id)); return v === true ? 4 : (q.bcsNo ? 0 : 2) + (v === false ? 1 : 0); };
  for (const q of pool) q.rank = rank(q);
  return shuffle(pool, Math.random).sort((a, b) => a.rank - b.rank);
}

export async function pickForUser(userId, topicIds, count, source = 'mixed') {
  return shuffle(takeDistinct(await ranked(userId, topicIds, source), count), Math.random).map((q) => q._id);
}

// Largest-remainder split of the paper in proportion to official marks.
export function splitByMarks(marks, total) {
  const sum = marks.reduce((a, b) => a + b, 0);
  const exact = marks.map((m) => (m * total) / sum);
  const n = exact.map(Math.floor);
  const order = exact.map((e, i) => [e - n[i], i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  for (let k = 0, left = total - n.reduce((a, b) => a + b, 0); k < left; k++) n[order[k][1]] += 1;
  return n;
}

// Deals questions from each topic in turn, so no topic crowds out the others. Real exam questions are dealt
// first, then practice ones, then those the candidate already knows.
export function acrossTopics(pool, count) {
  const groups = [[], [], []];
  for (const q of pool) groups[q.rank === 4 ? 2 : q.bcsNo ? 0 : 1].push(q);
  const out = groups.flatMap((group) => {
    const byTopic = new Map(), dealt = [];
    for (const q of group) byTopic.set(String(q.topic), [...(byTopic.get(String(q.topic)) || []), q]);
    for (let i = 0; dealt.length < group.length; i++) for (const l of byTopic.values()) if (l[i]) dealt.push(l[i]);
    return dealt;
  });
  return takeDistinct(out, count);
}

// A full paper in subject order with the official mark distribution.
export async function pickMock(userId, size) {
  const subjects = await Subject.find().sort('order').lean();
  const counts = splitByMarks(subjects.map((s) => s.marks), size);
  const parts = await Promise.all(subjects.map(async (s, i) => acrossTopics(await ranked(userId, await Topic.find({ subject: s._id }).distinct('_id')), counts[i])));
  return parts.flatMap((p) => shuffle(p, Math.random)).map((q) => q._id);
}
