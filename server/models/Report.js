import mongoose from 'mongoose';

const ref = (name) => ({ type: mongoose.Schema.Types.ObjectId, ref: name, required: true });
const schema = new mongoose.Schema({
  question: ref('Question'),
  user: ref('User'),
  reason: { type: String, enum: ['answer', 'text', 'outdated', 'other'], required: true },
  note: { type: String, trim: true, maxlength: 500, default: '' },
  open: { type: Boolean, default: true, index: true },
}, { timestamps: true });
// One report per candidate per question; sending again updates it.
schema.index({ user: 1, question: 1 }, { unique: true });

export default mongoose.model('Report', schema);
