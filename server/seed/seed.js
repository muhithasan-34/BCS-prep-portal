import crypto from 'node:crypto';
import { Meta, Question, Subject, Topic } from '../models/index.js';
import { loadSyllabus } from './parse.js';

// Safe to repeat. When the built-in content has not changed since last time, nothing is written.
// Otherwise new questions are added and real exam questions are brought up to date. Questions an admin
// edited or removed stay as the admin left them.
export async function seed() {
  const content = loadSyllabus();
  const value = crypto.createHash('sha256').update(JSON.stringify(content)).digest('hex');
  const questions = content.flatMap((s) => s.topics).reduce((n, t) => n + t.questions.length + t.past.length, 0);
  const topics = content.reduce((n, s) => n + s.topics.length, 0);
  if ((await Meta.findById('content'))?.value === value && await Question.estimatedDocumentCount() >= questions) return { topics, questions, added: 0 };

  const ops = [], replaced = [];
  for (const { topics: list, file, slug, ...s } of content) {
    const subject = await Subject.findOneAndUpdate({ slug }, { $set: s }, { upsert: true, returnDocument: 'after' });
    for (const [order, { questions: practice, past, replaced: old, slug: topicSlug, ...t }] of list.entries()) {
      const { _id: topic } = await Topic.findOneAndUpdate({ slug: topicSlug }, { $set: { ...t, order, subject: subject._id } }, { upsert: true, returnDocument: 'after' });
      replaced.push(...old);
      for (const { seedKey, ...q } of practice) ops.push({ updateOne: { filter: { seedKey }, update: { $setOnInsert: { ...q, topic, bcsNo: null, active: true } }, upsert: true } });
      for (const { seedKey, ...q } of past) {
        ops.push({ updateOne: { filter: { seedKey }, update: { $setOnInsert: { ...q, topic, active: true } }, upsert: true } });
        ops.push({ updateOne: { filter: { seedKey, edited: { $ne: true } }, update: { $set: { ...q, topic } } } });
      }
    }
  }
  const r = await Question.bulkWrite(ops);
  if (replaced.length) await Question.updateMany({ seedKey: { $in: replaced } }, { $set: { active: false } });
  // Exam questions that left the built-in content are hidden, not deleted, so old results still open.
  const keys = content.flatMap((x) => x.topics).flatMap((t) => t.past.map((q) => q.seedKey));
  await Question.updateMany({ seedKey: { $regex: /^(bcs|paper)\|/, $nin: keys }, edited: { $ne: true } }, { $set: { active: false } });
  await Meta.updateOne({ _id: 'content' }, { $set: { value } }, { upsert: true });
  return { topics, questions, added: r.upsertedCount };
}
