import { Attempt, DailyExam, Question, QuestionStat, Subject, Topic } from '../models/index.js';
import { HttpError, notFound, objectId } from '../middleware/errors.js';
import { closeExpired, finalize, isExpired } from '../services/grading.js';
import { pickForUser, pickMock } from '../services/questionPicker.js';
import { PAPER_TITLE } from './paperController.js';
import { dateKey } from '../services/dates.js';
import { shuffle } from '../seed/generators.js';

const SECONDS_PER_QUESTION = 36; // 200 questions in 2 hours
const summary = (a) => ({
  id: a._id, kind: a.kind, title: a.title, titleEn: a.titleEn, bcsNo: a.bcsNo, status: a.status, ranked: a.ranked, total: a.items.length,
  negativeMark: a.negativeMark, startedAt: a.startedAt, expiresAt: a.expiresAt, submittedAt: a.submittedAt,
  timeTakenSec: a.timeTakenSec, right: a.right, wrong: a.wrong, skipped: a.skipped, score: a.score, percent: a.percent,
});

export async function create(req, res) {
  const { kind, topicId, subjectId, dailyExamId } = req.body || {};
  const count = [10, 20, 30].includes(req.body?.count) ? req.body.count : 10;
  const source = req.body?.source === 'previous' ? 'previous' : 'mixed';
  const base = { user: req.user._id, negativeMark: req.body?.negative === true ? 0.5 : 0 };
  let ids, minutes;

  if (kind === 'daily') {
    const exam = await DailyExam.findById(objectId(dailyExamId, 'exam')).lean();
    if (!exam) throw notFound('exam');
    const today = dateKey();
    if (exam.dateKey > today) throw new HttpError(403, 'examNotOpen');
    await closeExpired({ user: req.user._id, dailyExam: exam._id });
    const open = await Attempt.findOne({ user: req.user._id, dailyExam: exam._id, status: 'in_progress' });
    if (open) return res.json({ id: open._id });
    const ranked = exam.dateKey === today;
    const taken = ranked && await Attempt.findOne({ user: req.user._id, dailyExam: exam._id, ranked: true }).select('status').lean();
    // A double click can create the paper between the two lookups; reopen it instead of refusing.
    if (taken?.status === 'in_progress') return res.json({ id: taken._id });
    if (taken) throw new HttpError(409, 'examTaken');
    Object.assign(base, { kind, dailyExam: exam._id, ranked, title: exam.title, titleEn: exam.titleEn, negativeMark: exam.negativeMark });
    ids = exam.questions; minutes = exam.durationMin;
  } else if (kind === 'topic') {
    const t = await Topic.findById(objectId(topicId, 'topic')).lean();
    if (!t) throw notFound('topic');
    Object.assign(base, { kind, topic: t._id, subject: t.subject, title: t.name, titleEn: t.nameEn });
    ids = await pickForUser(req.user._id, [t._id], count, source);
  } else if (kind === 'subject') {
    const s = await Subject.findById(objectId(subjectId, 'subject')).lean();
    if (!s) throw notFound('subject');
    Object.assign(base, { kind, subject: s._id, title: s.name, titleEn: s.nameEn });
    ids = await pickForUser(req.user._id, await Topic.find({ subject: s._id }).distinct('_id'), count, source);
  } else if (kind === 'review') {
    const wrong = await QuestionStat.find({ user: req.user._id, lastCorrect: false }).distinct('question');
    const active = await Question.find({ _id: { $in: wrong }, active: true }).distinct('_id');
    Object.assign(base, { kind, title: 'ভুলের খাতা থেকে কুইজ', titleEn: 'Quiz on my mistakes' });
    ids = shuffle(active, Math.random).slice(0, count);
  } else if (kind === 'paper') {
    const bcsNo = Number.isInteger(req.body.bcsNo) ? req.body.bcsNo : 0;
    const open = await unfinished(req.user._id, { kind, bcsNo });
    if (open) return res.json({ id: open._id });
    ids = (await Question.find({ bcsNo, active: true }).sort('paperQ').select('_id').lean()).map((q) => q._id);
    if (!bcsNo || !ids.length) throw notFound('paper');
    Object.assign(base, { kind, bcsNo, ...PAPER_TITLE(bcsNo), negativeMark: 0.5 });
  } else if (kind === 'mock') {
    const size = req.body.count === 100 ? 100 : 200;
    const open = await unfinished(req.user._id, { kind, items: { $size: size } });
    if (open) return res.json({ id: open._id });
    ids = await pickMock(req.user._id, size);
    Object.assign(base, { kind, title: 'পূর্ণাঙ্গ মডেল টেস্ট', titleEn: 'Full model test', negativeMark: 0.5 });
  } else throw new HttpError(400, 'badKind');

  if (!ids.length) throw new HttpError(400, 'noQuestions');
  minutes ??= Math.ceil((ids.length * SECONDS_PER_QUESTION) / 60);
  const now = Date.now();
  try {
    const a = await Attempt.create({ ...base, items: ids.map((question) => ({ question })), startedAt: now, expiresAt: now + minutes * 60e3 });
    res.status(201).json({ id: a._id });
  } catch (e) {
    if (e.code !== 11000) throw e;
    const open = await Attempt.findOne({ user: req.user._id, dailyExam: base.dailyExam, ranked: true });
    res.json({ id: open._id });
  }
}

// A long paper left open is resumed, not replaced: its clock is still running.
async function unfinished(user, filter) {
  await closeExpired({ user, ...filter });
  return Attempt.findOne({ user, ...filter, status: 'in_progress' }).select('_id').lean();
}

async function own(req) {
  const a = await Attempt.findOne({ _id: objectId(req.params.id, 'quiz'), user: req.user._id });
  if (!a) throw notFound('quiz');
  return a.status === 'in_progress' && isExpired(a) ? finalize(a) : a;
}

async function view(a, userId) {
  const done = a.status === 'submitted';
  const [questions, marks] = await Promise.all([
    Question.find({ _id: { $in: a.items.map((i) => i.question) } }).populate({ path: 'topic', select: 'name nameEn slug subject', populate: { path: 'subject', select: 'slug name nameEn' } }).lean(),
    done ? QuestionStat.find({ user: userId, bookmarked: true, question: { $in: a.items.map((i) => i.question) } }).distinct('question') : [],
  ]);
  const by = new Map(questions.map((q) => [String(q._id), q]));
  const starred = new Set(marks.map(String));
  return {
    ...summary(a), now: new Date(),
    items: a.items.map((i) => {
      const q = by.get(String(i.question));
      const item = { id: i.question, text: q.text, options: q.options, bcsNo: q.bcsNo, exam: q.exam, asOf: q.asOf, selected: i.selected };
      if (done) Object.assign(item, { answerIndex: i.correctIndex, explanation: q.explanation, topic: { name: q.topic.name, nameEn: q.topic.nameEn, slug: q.topic.slug, subject: { slug: q.topic.subject.slug, name: q.topic.subject.name, nameEn: q.topic.subject.nameEn } }, bookmarked: starred.has(String(i.question)) });
      return item;
    }),
  };
}

export async function show(req, res) { res.json({ attempt: await view(await own(req), req.user._id) }); }

function readAnswers(body, attempt) {
  const answers = body?.answers;
  if (!answers || typeof answers !== 'object' || Array.isArray(answers)) throw new HttpError(400, 'badAnswers');
  const set = {};
  attempt.items.forEach((it, i) => {
    const v = answers[String(it.question)];
    if (v === undefined) return;
    if (v !== null && !(Number.isInteger(v) && v >= 0 && v <= 3)) throw new HttpError(400, 'badAnswers');
    set[`items.${i}.selected`] = v;
  });
  return set;
}
const store = (a, set) => (Object.keys(set).length
  ? Attempt.findOneAndUpdate({ _id: a._id, status: 'in_progress' }, { $set: set }, { returnDocument: 'after' }) : a);

export async function saveAnswers(req, res) {
  const a = await own(req);
  if (a.status !== 'in_progress' || !await store(a, readAnswers(req.body, a))) throw new HttpError(409, 'timeUp');
  res.json({ ok: true });
}

export async function submit(req, res) {
  let a = await own(req);
  if (a.status === 'in_progress') {
    if (req.body?.answers) a = await store(a, readAnswers(req.body, a)) || a;
    a = await finalize(a);
  }
  res.json({ attempt: await view(a, req.user._id) });
}

export async function list(req, res) {
  await closeExpired({ user: req.user._id });
  const page = Math.max(1, Math.min(1000, parseInt(req.query.page, 10) || 1)), size = 15;
  const filter = { user: req.user._id };
  if (['topic', 'subject', 'review', 'daily', 'paper', 'mock'].includes(req.query.kind)) filter.kind = req.query.kind;
  const [rows, total] = await Promise.all([Attempt.find(filter).sort({ startedAt: -1 }).skip((page - 1) * size).limit(size).lean(), Attempt.countDocuments(filter)]);
  res.json({ attempts: rows.map(summary), page, pages: Math.max(1, Math.ceil(total / size)), total });
}
