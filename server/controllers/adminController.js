import { parse } from 'csv-parse/sync';
import { Question, Topic } from '../models/index.js';
import { langOf, say } from '../config/messages.js';
import { HttpError, modelKey, notFound, objectId } from '../middleware/errors.js';

const bnToEn = (s) => String(s ?? '').replace(/[০-৯]/g, (d) => '০১২৩৪৫৬৭৮৯'.indexOf(d));
const LETTERS = { a: 0, b: 1, c: 2, d: 3, ক: 0, খ: 1, গ: 2, ঘ: 3, 1: 0, 2: 1, 3: 2, 4: 3 };

function clean(input, topicBySlug) {
  const topic = topicBySlug.get(String(input.topic ?? '').trim());
  if (!topic) throw new HttpError(400, 'noTopic', { slug: String(input.topic ?? '').slice(0, 60) });
  const text = String(input.text ?? '').trim(), explanation = String(input.explanation ?? '').trim();
  const options = (Array.isArray(input.options) ? input.options : []).map((o) => String(o ?? '').trim());
  if (!text) throw new HttpError(400, 'needText');
  if (options.length !== 4 || options.some((o) => !o) || new Set(options).size !== 4) throw new HttpError(400, 'badOptions');
  const answerIndex = LETTERS[bnToEn(input.answer).trim().toLowerCase()];
  if (answerIndex === undefined) throw new HttpError(400, 'badKey');
  if (!explanation) throw new HttpError(400, 'needExplanation');
  const no = bnToEn(input.bcsNo).trim();
  if (no && !/^[1-9]\d?$/.test(no)) throw new HttpError(400, 'badBcsNo');
  return { topic: topic._id, text, options, answerIndex, explanation, bcsNo: no ? Number(no) : null };
}
const topicMap = async () => new Map((await Topic.find().select('slug').lean()).map((t) => [t.slug, t]));
export const row = (q) => ({ id: q._id, text: q.text, options: q.options, answerIndex: q.answerIndex, explanation: q.explanation, bcsNo: q.bcsNo, asOf: q.asOf, topic: { slug: q.topic.slug, name: q.topic.name, nameEn: q.topic.nameEn } });

export async function list(req, res) {
  const page = Math.max(1, Math.min(1000, parseInt(req.query.page, 10) || 1)), size = 20, filter = { active: true };
  if (typeof req.query.topic === 'string' && req.query.topic) filter.topic = (await Topic.findOne({ slug: req.query.topic }).select('_id').lean())?._id ?? null;
  if (typeof req.query.q === 'string' && req.query.q.trim()) filter.text = { $regex: req.query.q.trim().slice(0, 80).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
  if (req.query.source === 'previous') filter.bcsNo = { $ne: null };
  if (req.query.source === 'practice') filter.bcsNo = null;
  const [rows, total] = await Promise.all([Question.find(filter).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * size).limit(size).populate('topic', 'slug name nameEn').lean(), Question.countDocuments(filter)]);
  res.json({ questions: rows.map(row), total, page, pages: Math.max(1, Math.ceil(total / size)) });
}
export async function create(req, res) {
  const q = await Question.create(clean(req.body || {}, await topicMap()));
  res.status(201).json({ question: row(await q.populate('topic', 'slug name nameEn')) });
}
export async function update(req, res) {
  const q = await Question.findOneAndUpdate({ _id: objectId(req.params.id, 'question'), active: true }, { $set: { ...clean(req.body || {}, await topicMap()), edited: true } }, { returnDocument: 'after', runValidators: true }).populate('topic', 'slug name nameEn');
  if (!q) throw notFound('question');
  res.json({ question: row(q) });
}
// Hidden rather than deleted, so results that used the question stay readable.
export async function remove(req, res) {
  const q = await Question.findOneAndUpdate({ _id: objectId(req.params.id, 'question'), active: true }, { $set: { active: false } });
  if (!q) throw notFound('question');
  res.json({ ok: true });
}

const COLUMNS = ['topic', 'bcs_no', 'question', 'option_a', 'option_b', 'option_c', 'option_d', 'answer', 'explanation'];
export async function importCsv(req, res) {
  if (typeof req.body?.csv !== 'string' || !req.body.csv.trim()) throw new HttpError(400, 'needCsv');
  let rows;
  try { rows = parse(req.body.csv, { columns: (h) => h.map((c) => c.trim().toLowerCase()), bom: true, skip_empty_lines: true, trim: true, info: true }); }
  catch (e) { throw new HttpError(400, 'badCsv', { line: e.lines ?? '?' }); }
  if (!rows.length) throw new HttpError(400, 'emptyCsv');
  const missing = COLUMNS.filter((c) => !(c in rows[0].record));
  if (missing.length) throw new HttpError(400, 'missingColumns', { list: missing.join(', ') });
  if (rows.length > 3000) throw new HttpError(400, 'bigCsv');
  const topics = await topicMap(), errors = [], docs = [];
  const have = new Set((await Question.find({ active: true }).select('topic text').lean()).map((q) => `${q.topic}|${q.text}`));
  let duplicates = 0;
  for (const { record: r, info } of rows) {
    try {
      const d = clean({ topic: r.topic, bcsNo: r.bcs_no, text: r.question, options: [r.option_a, r.option_b, r.option_c, r.option_d], answer: r.answer, explanation: r.explanation }, topics);
      const err = new Question(d).validateSync();
      if (err) throw new HttpError(400, modelKey(err));
      const key = `${d.topic}|${d.text}`;
      if (have.has(key)) { duplicates += 1; continue; }
      have.add(key); docs.push(d);
    } catch (e) { if (!(e instanceof HttpError)) throw e; errors.push({ line: info.lines, message: say(langOf(req), e.key, e.vars) }); }
  }
  if (docs.length) await Question.insertMany(docs);
  res.json({ added: docs.length, duplicates, errors: errors.slice(0, 50), failed: errors.length });
}
export function template(_req, res) {
  const sample = ['writers-works', '', 'Who wrote ‘Macbeth’?', 'William Shakespeare', 'John Milton', 'John Keats', 'T. S. Eliot', 'a', 'A tragedy by Shakespeare.'];
  res.type('text/csv').attachment('question-template.csv').send(`\uFEFF${COLUMNS.join(',')}\n${sample.join(',')}\n`);
}
