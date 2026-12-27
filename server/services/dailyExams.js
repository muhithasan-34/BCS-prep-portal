import { Attempt, DailyExam, Question, Subject, Topic } from '../models/index.js';
import { rng, shuffle } from '../seed/generators.js';
import { dateKey, dayNumber, isFriday, keyFromDay } from './dates.js';
import { acrossTopics, splitByMarks } from './questionPicker.js';

// Takes one topic from each subject in turn, so neighbouring days cover different subjects.
async function rotation() {
  const subjects = await Subject.find().sort('order').lean();
  const lists = await Promise.all(subjects.map((s) => Topic.find({ subject: s._id }).sort('order').lean()));
  const out = [];
  for (let i = 0; lists.some((l) => i < l.length); i++) for (const l of lists) if (l[i]) out.push(l[i]);
  return { subjects, lists, out };
}

// Raise this when the way papers are built changes: papers for coming days that nobody has opened are then rebuilt.
const VERSION = 2;

async function build(key, { subjects, lists, out }) {
  const r = rng(`exam${key}`);
  const draw = async (topicIds, count) => {
    const pool = await Question.find({ topic: { $in: topicIds }, active: true }).sort('_id').select('_id topic factKey bcsNo').lean();
    return shuffle(acrossTopics(shuffle(pool, r), count), r).map((q) => q._id);
  };
  if (isFriday(key)) {
    const counts = splitByMarks(subjects.map((s) => s.marks), 50);
    const questions = [];
    for (let i = 0; i < subjects.length; i++) questions.push(...await draw(lists[i].map((t) => t._id), counts[i]));
    return { dateKey: key, type: 'full', version: VERSION, title: 'সাপ্তাহিক মডেল টেস্ট: ১০ বিষয়', titleEn: 'Weekly model test: 10 subjects', topics: [], questions, durationMin: 30 };
  }
  // Fridays are skipped when counting, so no topic falls out of the rotation.
  const day = dayNumber(key);
  const n = day - Math.floor((day + 6) / 7);
  const topics = [out[(2 * n) % out.length], out[(2 * n + 1) % out.length]];
  const questions = [...await draw([topics[0]._id], 15), ...await draw([topics[1]._id], 15)];
  return { dateKey: key, type: 'topic', version: VERSION, title: topics.map((t) => t.name).join(' + '), titleEn: topics.map((t) => t.nameEn || t.name).join(' + '), topics: topics.map((t) => t._id), questions, durationMin: 18 };
}

async function dropOutdated() {
  const old = await DailyExam.find({ dateKey: { $gt: dateKey() }, version: { $ne: VERSION } }).distinct('_id');
  if (!old.length) return;
  const used = await Attempt.find({ dailyExam: { $in: old } }).distinct('dailyExam');
  await DailyExam.deleteMany({ _id: { $in: old, $nin: used } });
}

export async function ensureExams(fromKey, toKey) {
  await dropOutdated();
  const keys = [];
  for (let d = dayNumber(fromKey); d <= dayNumber(toKey); d++) keys.push(keyFromDay(d));
  const have = new Set((await DailyExam.find({ dateKey: { $in: keys } }).select('dateKey').lean()).map((e) => e.dateKey));
  const missing = keys.filter((k) => !have.has(k));
  if (missing.length) {
    const plan = await rotation();
    if (!plan.out.length) return [];
    for (const key of missing) {
      const exam = await build(key, plan);
      // Two requests may build the same day at once; the unique dateKey keeps the first.
      await DailyExam.updateOne({ dateKey: key }, { $setOnInsert: exam }, { upsert: true }).catch((e) => { if (e.code !== 11000) throw e; });
    }
  }
  return DailyExam.find({ dateKey: { $in: keys } }).sort('dateKey').lean();
}
