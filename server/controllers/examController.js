import { Attempt, DailyExam } from '../models/index.js';
import { notFound, objectId } from '../middleware/errors.js';
import { ensureExams } from '../services/dailyExams.js';
import { closeExpired } from '../services/grading.js';
import { addDays, dateKey, endOfDay } from '../services/dates.js';

export async function schedule(req, res) {
  const today = dateKey();
  await closeExpired({ user: req.user._id });
  const exams = await ensureExams(addDays(today, -7), addDays(today, 14));
  const ids = exams.map((e) => e._id);
  const [mine, takers] = await Promise.all([
    Attempt.find({ user: req.user._id, dailyExam: { $in: ids } }).sort({ ranked: 1, startedAt: 1 }).lean(),
    Attempt.aggregate([{ $match: { dailyExam: { $in: ids }, ranked: true } }, { $group: { _id: '$dailyExam', n: { $sum: 1 } } }]),
  ]);
  const my = new Map(mine.map((a) => [String(a.dailyExam), a])); // a ranked attempt wins over late practice
  const n = new Map(takers.map((t) => [String(t._id), t.n]));
  res.json({
    today, closesAt: endOfDay(today),
    exams: exams.map((e) => {
      const a = my.get(String(e._id));
      return {
        id: e._id, dateKey: e.dateKey, type: e.type, title: e.title, titleEn: e.titleEn, questions: e.questions.length, durationMin: e.durationMin, negativeMark: e.negativeMark,
        state: e.dateKey === today ? 'today' : e.dateKey < today ? 'past' : 'upcoming', takers: n.get(String(e._id)) || 0,
        attempt: a ? { id: a._id, status: a.status, ranked: a.ranked, score: a.score, percent: a.percent } : null,
      };
    }),
  });
}

export async function leaderboard(req, res) {
  const exam = await DailyExam.findById(objectId(req.params.id, 'exam')).lean();
  if (!exam) throw notFound('exam');
  await closeExpired({ dailyExam: exam._id });
  const filter = { dailyExam: exam._id, ranked: true, status: 'submitted' };
  const [top, total, mine] = await Promise.all([
    Attempt.find(filter).sort({ score: -1, timeTakenSec: 1, submittedAt: 1, _id: 1 }).limit(50).populate('user', 'name').lean(),
    Attempt.countDocuments(filter), Attempt.findOne({ ...filter, user: req.user._id }).lean(),
  ]);
  let myRank = null;
  if (mine) {
    const { score, timeTakenSec: t, submittedAt: s, _id } = mine;
    myRank = 1 + await Attempt.countDocuments({ ...filter, $or: [{ score: { $gt: score } }, { score, timeTakenSec: { $lt: t } }, { score, timeTakenSec: t, submittedAt: { $lt: s } }, { score, timeTakenSec: t, submittedAt: s, _id: { $lt: _id } }] });
  }
  res.json({
    exam: { id: exam._id, title: exam.title, titleEn: exam.titleEn, dateKey: exam.dateKey, questions: exam.questions.length }, total, myRank,
    myAttempt: mine?._id || null,
    rows: top.map((a, i) => ({ rank: i + 1, name: a.user?.name || '—', me: String(a.user?._id) === req.user.id, right: a.right, wrong: a.wrong, score: a.score, timeTakenSec: a.timeTakenSec })),
  });
}
