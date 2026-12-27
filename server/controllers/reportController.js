import { Question, Report } from '../models/index.js';
import { HttpError, notFound, objectId } from '../middleware/errors.js';
import { row } from './adminController.js';

export async function create(req, res) {
  const question = objectId(req.params.id, 'question');
  if (!await Question.exists({ _id: question, active: true })) throw notFound('question');
  const { reason, note } = req.body || {};
  if (!['answer', 'text', 'outdated', 'other'].includes(reason)) throw new HttpError(400, 'badReason');
  await Report.updateOne({ user: req.user._id, question }, { $set: { reason, note: typeof note === 'string' ? note.trim().slice(0, 500) : '', open: true } }, { upsert: true });
  res.status(201).json({ ok: true });
}
export async function list(_req, res) {
  const rows = await Report.find({ open: true }).sort('-updatedAt').limit(200).populate({ path: 'question', populate: { path: 'topic', select: 'slug name nameEn' } }).populate('user', 'name').lean();
  res.json({ reports: rows.filter((r) => r.question?.active).map((r) => ({ id: r._id, reason: r.reason, note: r.note, createdAt: r.updatedAt, by: r.user?.name || '—', question: row(r.question) })) });
}
export async function resolve(req, res) {
  const r = await Report.findOneAndUpdate({ _id: objectId(req.params.id, 'report'), open: true }, { $set: { open: false } });
  if (!r) throw notFound('report');
  res.json({ ok: true });
}
