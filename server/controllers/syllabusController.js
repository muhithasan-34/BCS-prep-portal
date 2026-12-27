import { Question, QuestionStat, Subject, Topic } from '../models/index.js';
import { notFound } from '../middleware/errors.js';

export async function syllabus(_req, res) {
  const [subjects, topics, counts] = await Promise.all([
    Subject.find().sort('order').lean(), Topic.find().sort('order').lean(),
    Question.aggregate([{ $match: { active: true } }, { $group: { _id: '$topic', n: { $sum: 1 }, past: { $sum: { $cond: [{ $gt: ['$bcsNo', 0] }, 1, 0] } } } }]),
  ]);
  const n = new Map(counts.map((c) => [String(c._id), c]));
  res.json({
    subjects: subjects.map((s) => ({
      id: s._id, slug: s.slug, name: s.name, nameEn: s.nameEn, short: s.short, shortEn: s.shortEn, marks: s.marks,
      topics: topics.filter((t) => String(t.subject) === String(s._id))
        .map((t) => ({ id: t._id, slug: t.slug, name: t.name, nameEn: t.nameEn, syllabus: t.syllabus, syllabusEn: t.syllabusEn, questions: n.get(String(t._id))?.n || 0, previous: n.get(String(t._id))?.past || 0 })),
    })),
  });
}

export async function topic(req, res) {
  const t = await Topic.findOne({ slug: String(req.params.slug) }).populate('subject').lean();
  if (!t) throw notFound('topic');
  const [siblings, total, previous, stats] = await Promise.all([
    Topic.find({ subject: t.subject._id }).sort('order').select('slug name nameEn').lean(),
    Question.countDocuments({ topic: t._id, active: true }),
    Question.countDocuments({ topic: t._id, active: true, bcsNo: { $ne: null } }),
    QuestionStat.find({ user: req.user._id, topic: t._id, lastCorrect: { $ne: null } }).select('lastCorrect').lean(),
  ]);
  const i = siblings.findIndex((s) => s.slug === t.slug);
  res.json({
    topic: { id: t._id, slug: t.slug, name: t.name, nameEn: t.nameEn, syllabus: t.syllabus, syllabusEn: t.syllabusEn, guide: t.guide, guideEn: t.guideEn, points: t.points, pointsEn: t.pointsEn,
      subject: { id: t.subject._id, slug: t.subject.slug, name: t.subject.name, nameEn: t.subject.nameEn, marks: t.subject.marks } },
    prev: siblings[i - 1] || null, next: siblings[i + 1] || null,
    total, previous, answered: stats.length, right: stats.filter((s) => s.lastCorrect).length,
    studied: req.user.studiedTopics.some((x) => x.equals(t._id)),
  });
}

export async function setStudied(req, res) {
  const t = await Topic.findOne({ slug: String(req.params.slug) }).select('_id').lean();
  if (!t) throw notFound('topic');
  const studied = req.body?.studied === true;
  await req.user.updateOne({ [studied ? '$addToSet' : '$pull']: { studiedTopics: t._id } });
  res.json({ studied });
}
