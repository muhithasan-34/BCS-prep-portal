import mongoose from 'mongoose';

const ref = (name) => ({ type: mongoose.Schema.Types.ObjectId, ref: name });
const schema = new mongoose.Schema({
  user: { ...ref('User'), required: true },
  kind: { type: String, enum: ['topic', 'subject', 'review', 'daily', 'paper', 'mock'], required: true },
  title: { type: String, required: true },
  titleEn: String,
  bcsNo: Number, // for kind 'paper'
  topic: ref('Topic'),
  subject: ref('Subject'),
  dailyExam: ref('DailyExam'),
  ranked: { type: Boolean, default: false },
  items: [{
    _id: false,
    question: { ...ref('Question'), required: true },
    selected: { type: Number, min: 0, max: 3, default: null },
    correctIndex: { type: Number, default: null }, // copied at grading time
  }],
  negativeMark: { type: Number, default: 0 },
  startedAt: { type: Date, default: Date.now },
  expiresAt: { type: Date, required: true },
  submittedAt: Date,
  timeTakenSec: Number,
  status: { type: String, enum: ['in_progress', 'submitted'], default: 'in_progress' },
  right: Number, wrong: Number, skipped: Number, score: Number, percent: Number,
});
schema.index({ user: 1, startedAt: -1 });
schema.index({ dailyExam: 1, ranked: 1, score: -1, timeTakenSec: 1 });
// One ranked attempt per candidate per daily exam, enforced by the database.
schema.index({ user: 1, dailyExam: 1 }, { unique: true, partialFilterExpression: { ranked: true } });

export default mongoose.model('Attempt', schema);
