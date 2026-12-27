import mongoose from 'mongoose';

// One row per candidate per question: drives progress, the mistake notebook and bookmarks.
const schema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  question: { type: mongoose.Schema.Types.ObjectId, ref: 'Question', required: true },
  topic: { type: mongoose.Schema.Types.ObjectId, ref: 'Topic', required: true },
  right: { type: Number, default: 0 },
  wrong: { type: Number, default: 0 },
  lastCorrect: { type: Boolean, default: null },
  bookmarked: { type: Boolean, default: false },
}, { timestamps: true });
schema.index({ user: 1, question: 1 }, { unique: true });
schema.index({ user: 1, topic: 1 });

export default mongoose.model('QuestionStat', schema);
