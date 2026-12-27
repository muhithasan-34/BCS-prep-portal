import { Attempt, Question, QuestionStat, Subject, Topic } from '../models/index.js';
import { closeExpired } from '../services/grading.js';
import { addDays, dateKey, streak } from '../services/dates.js';

export async function progress(req, res) {
  const user = req.user._id;
  await closeExpired({ user });
  const [subjects, topics, counts, stats, recent, totals] = await Promise.all([
    Subject.find().sort('order').lean(), Topic.find().sort('order').select('slug name nameEn subject').lean(),
    Question.aggregate([{ $match: { active: true } }, { $group: { _id: '$topic', n: { $sum: 1 } } }]),
    QuestionStat.aggregate([
      { $match: { user, lastCorrect: { $ne: null } } },
      { $lookup: { from: 'questions', localField: 'question', foreignField: '_id', as: 'q', pipeline: [{ $match: { active: true } }, { $project: { _id: 1 } }] } },
      { $match: { 'q.0': { $exists: true } } },
      { $group: { _id: '$topic', seen: { $sum: 1 }, known: { $sum: { $cond: ['$lastCorrect', 1, 0] } }, right: { $sum: '$right' }, wrong: { $sum: '$wrong' } } },
    ]),
    Attempt.find({ user, status: 'submitted' }).sort({ submittedAt: -1 }).limit(20).select('title titleEn kind percent score submittedAt right wrong skipped').lean(),
    Attempt.aggregate([{ $match: { user, status: 'submitted' } }, { $group: { _id: null, n: { $sum: 1 }, avg: { $avg: '$percent' }, daily: { $sum: { $cond: [{ $and: ['$ranked', { $eq: ['$kind', 'daily'] }] }, 1, 0] } } } }]),
  ]);
  const map = (rows) => new Map(rows.map((r) => [String(r._id), r]));
  const count = map(counts), stat = map(stats), studied = new Set(req.user.studiedTopics.map(String));
  const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
  const topicRows = topics.map((t) => {
    const s = stat.get(String(t._id)) || { seen: 0, known: 0, right: 0, wrong: 0 }, total = count.get(String(t._id))?.n || 0;
    return { id: t._id, slug: t.slug, name: t.name, nameEn: t.nameEn, subject: t.subject, total, seen: s.seen, known: s.known,
      right: s.right, wrong: s.wrong, accuracy: s.right + s.wrong ? pct(s.right, s.right + s.wrong) : null, mastery: pct(s.known, total), studied: studied.has(String(t._id)) };
  });
  const sum = (rows, k) => rows.reduce((n, r) => n + r[k], 0);
  const today = dateKey();
  res.json({
    subjects: subjects.map((s) => {
      const rows = topicRows.filter((t) => String(t.subject) === String(s._id)), right = sum(rows, 'right'), wrong = sum(rows, 'wrong');
      return { id: s._id, slug: s.slug, name: s.name, nameEn: s.nameEn, short: s.short, shortEn: s.shortEn, marks: s.marks, topics: rows,
        mastery: pct(sum(rows, 'known'), sum(rows, 'total')), accuracy: right + wrong ? pct(right, right + wrong) : null, studied: rows.filter((r) => r.studied).length };
    }),
    totals: {
      questions: sum(topicRows, 'total'), seen: sum(topicRows, 'seen'), known: sum(topicRows, 'known'),
      right: sum(topicRows, 'right'), wrong: sum(topicRows, 'wrong'), topics: topicRows.length, studied: studied.size,
      quizzes: totals[0]?.n || 0, dailyExams: totals[0]?.daily || 0, average: totals[0] ? Math.round(totals[0].avg * 10) / 10 : null,
      streak: streak(req.user.activeDays, today),
    },
    week: Array.from({ length: 7 }, (_, i) => { const d = addDays(today, i - 6); return { dateKey: d, active: req.user.activeDays.includes(d) }; }),
    weak: topicRows.filter((t) => t.seen >= 5 && t.accuracy < 70).sort((a, b) => a.accuracy - b.accuracy).slice(0, 5),
    recent: recent.map((a) => ({ id: a._id, title: a.title, titleEn: a.titleEn, kind: a.kind, percent: a.percent, score: a.score, submittedAt: a.submittedAt, right: a.right, wrong: a.wrong, skipped: a.skipped })),
  });
}
