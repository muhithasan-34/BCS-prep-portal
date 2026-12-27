import { Question, QuestionStat, Topic } from '../models/index.js';
import { HttpError, notFound, objectId } from '../middleware/errors.js';
import { recordAnswers } from '../services/grading.js';
import { takeDistinct } from '../services/questionPicker.js';

export const view = (q, stat) => ({
  id: q._id, text: q.text, options: q.options, bcsNo: q.bcsNo, exam: q.exam, asOf: q.asOf,
  topic: q.topic?.name ? { name: q.topic.name, nameEn: q.topic.nameEn, slug: q.topic.slug } : undefined,
  bookmarked: !!stat?.bookmarked, lastCorrect: stat?.lastCorrect ?? null,
});
export const withStats = async (userId, questions) => {
  const stats = await QuestionStat.find({ user: userId, question: { $in: questions.map((q) => q._id) } }).lean();
  const by = new Map(stats.map((s) => [String(s.question), s]));
  return questions.map((q) => view(q, by.get(String(q._id))));
};

// The answer key is never part of a list; it is sent only by check().
export async function byTopic(req, res) {
  const t = await Topic.findOne({ slug: String(req.params.slug) }).select('_id').lean();
  if (!t) throw notFound('topic');
  const questions = await Question.find({ topic: t._id, active: true }).sort({ bcsNo: -1, _id: 1 }).lean();
  // Past-paper questions first; reversed versions of a fact go last so neighbours do not give each other away.
  res.json({ questions: await withStats(req.user._id, takeDistinct(questions, questions.length)) });
}

export async function check(req, res) {
  const q = await Question.findOne({ _id: objectId(req.params.id, 'question'), active: true }).lean();
  if (!q) throw notFound('question');
  const { selected } = req.body || {};
  // selected = null means "just show me the answer" and is not counted as an attempt.
  if (selected !== null && !(Number.isInteger(selected) && selected >= 0 && selected <= 3)) throw new HttpError(400, 'chooseOne');
  const correct = selected === q.answerIndex;
  if (selected !== null) await recordAnswers(req.user._id, [{ question: q._id, topic: q.topic, correct }]);
  res.json({ correct: selected === null ? null : correct, answerIndex: q.answerIndex, explanation: q.explanation });
}

export async function bookmark(req, res) {
  const q = await Question.findOne({ _id: objectId(req.params.id, 'question'), active: true }).select('topic').lean();
  if (!q) throw notFound('question');
  const bookmarked = req.body?.bookmarked === true;
  await QuestionStat.updateOne({ user: req.user._id, question: q._id }, { $set: { bookmarked }, $setOnInsert: { topic: q.topic } }, { upsert: true });
  res.json({ bookmarked });
}

export async function notebook(req, res) {
  const filter = req.query.type === 'bookmarks' ? { bookmarked: true } : { lastCorrect: false };
  const stats = await QuestionStat.find({ user: req.user._id, ...filter }).sort('-updatedAt').limit(200).select('question').lean();
  const questions = await Question.find({ _id: { $in: stats.map((s) => s.question) }, active: true }).populate('topic', 'name nameEn slug').lean();
  const by = new Map(questions.map((q) => [String(q._id), q]));
  res.json({ questions: await withStats(req.user._id, stats.map((s) => by.get(String(s.question))).filter(Boolean)) });
}
