import { Attempt, Question } from '../models/index.js';
import { notFound } from '../middleware/errors.js';
import { PAPER_YEARS } from '../seed/papers.js';
import { withStats } from './questionController.js';

const bn = (n) => String(n).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[d]);
const suffix = (n) => (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
export const PAPER_TITLE = (no) => ({ title: `${bn(no)}তম বিসিএস প্রিলিমিনারি`, titleEn: `${no}${suffix(no)} BCS preliminary` });

export async function list(req, res) {
  const [counts, mine] = await Promise.all([
    Question.aggregate([{ $match: { bcsNo: { $gt: 0 }, active: true } }, { $group: { _id: '$bcsNo', total: { $sum: 1 } } }, { $sort: { _id: -1 } }]),
    Attempt.find({ user: req.user._id, kind: 'paper' }).select('bcsNo status score percent right wrong skipped expiresAt').sort({ percent: 1 }).lean(),
  ]);
  const best = new Map(mine.filter((a) => a.status === 'submitted').map((a) => [a.bcsNo, { score: a.score, total: a.right + a.wrong + a.skipped }]));
  const open = new Set(mine.filter((a) => a.status === 'in_progress' && a.expiresAt > new Date()).map((a) => a.bcsNo));
  res.json({ papers: counts.map(({ _id: no, total }) => ({ no, total, year: PAPER_YEARS[no] || null, best: best.get(no) || null, open: open.has(no) })) });
}

export async function show(req, res) {
  const no = /^\d{1,2}$/.test(req.params.no) ? Number(req.params.no) : 0;
  const rows = no ? await Question.find({ bcsNo: no, active: true }).sort('paperQ')
    .populate({ path: 'topic', select: 'name nameEn slug subject', populate: { path: 'subject', select: 'slug name nameEn order' } }).lean() : [];
  if (!rows.length) throw notFound('paper');
  const subjects = new Map();
  for (const { topic: { subject: s } } of rows) subjects.set(s.slug, { slug: s.slug, name: s.name, nameEn: s.nameEn, order: s.order, count: (subjects.get(s.slug)?.count || 0) + 1 });
  const questions = await withStats(req.user._id, rows);
  questions.forEach((q, i) => { q.topic.subject = rows[i].topic.subject.slug; });
  res.json({ paper: { no, year: PAPER_YEARS[no] || null }, subjects: [...subjects.values()].sort((a, b) => a.order - b.order), questions });
}
