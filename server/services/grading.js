import { Attempt, Question, QuestionStat, User } from '../models/index.js';
import { dateKey } from './dates.js';

export const GRACE_MS = 10_000; // allows for a slow connection at the final second

export function grade(items, keyById, negativeMark) {
  let right = 0, wrong = 0;
  const graded = items.map((it) => {
    const correctIndex = keyById.get(String(it.question));
    if (it.selected != null) { if (it.selected === correctIndex) right += 1; else wrong += 1; }
    return { question: it.question, selected: it.selected ?? null, correctIndex };
  });
  const score = right - wrong * negativeMark;
  const percent = items.length ? Math.max(0, Math.round((score / items.length) * 1000) / 10) : 0;
  return { items: graded, right, wrong, skipped: items.length - right - wrong, score, percent };
}

export async function recordAnswers(userId, answers) {
  if (!answers.length) return;
  await QuestionStat.bulkWrite(answers.map(({ question, topic, correct }) => ({
    updateOne: {
      filter: { user: userId, question },
      update: { $inc: { [correct ? 'right' : 'wrong']: 1 }, $set: { lastCorrect: correct }, $setOnInsert: { topic } },
      upsert: true,
    },
  })), { ordered: false });
  await User.updateOne({ _id: userId }, { $addToSet: { activeDays: dateKey() } });
}

export async function finalize(attempt, now = new Date()) {
  const questions = await Question.find({ _id: { $in: attempt.items.map((i) => i.question) } }).select('answerIndex topic').lean();
  const keyById = new Map(questions.map((q) => [String(q._id), q.answerIndex]));
  const topicById = new Map(questions.map((q) => [String(q._id), q.topic]));
  const submittedAt = now > attempt.expiresAt ? attempt.expiresAt : now;
  const result = grade(attempt.items, keyById, attempt.negativeMark);
  // The status filter makes a double submit harmless: only one call grades and records.
  const done = await Attempt.findOneAndUpdate(
    { _id: attempt._id, status: 'in_progress' },
    { $set: { ...result, submittedAt, status: 'submitted', timeTakenSec: Math.round((submittedAt - attempt.startedAt) / 1000) } },
    { returnDocument: 'after' },
  );
  if (!done) return Attempt.findById(attempt._id);
  await recordAnswers(attempt.user, result.items.filter((i) => i.selected != null)
    .map((i) => ({ question: i.question, topic: topicById.get(String(i.question)), correct: i.selected === i.correctIndex })));
  return done;
}

export const isExpired = (a, now = Date.now()) => now > +a.expiresAt + GRACE_MS;

// Closes papers whose time ran out while the candidate was away.
export async function closeExpired(filter) {
  const late = await Attempt.find({ ...filter, status: 'in_progress', expiresAt: { $lt: new Date(Date.now() - GRACE_MS) } });
  for (const a of late) await finalize(a);
}
