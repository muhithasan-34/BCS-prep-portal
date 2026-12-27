import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  topic: { type: mongoose.Schema.Types.ObjectId, ref: 'Topic', required: true, index: true },
  text: { type: String, required: true, trim: true, maxlength: 1000 },
  options: {
    type: [{ type: String, trim: true, maxlength: 400 }],
    validate: [(o) => o.length === 4 && o.every(Boolean) && new Set(o).size === 4, 'badOptions'],
  },
  answerIndex: { type: Number, required: true, min: 0, max: 3 },
  explanation: { type: String, required: true, trim: true, maxlength: 3000 },
  bcsNo: { type: Number, min: 1, max: 99, default: null }, // set only for a real past-paper question
  paperQ: Number, // its number in that paper
  exam: { type: new mongoose.Schema({ bn: String, en: String }, { _id: false }), default: undefined }, // a job exam outside the BCS
  asOf: String, // month of the facts, for current-affairs questions
  factKey: String, // questions testing the same fact share this, so one quiz does not leak its own answer
  seedKey: { type: String, unique: true, sparse: true },
  edited: { type: Boolean, default: false }, // changed by an admin, so updates to the built-in content skip it
  active: { type: Boolean, default: true },
}, { timestamps: true });
schema.index({ bcsNo: 1, paperQ: 1 });

export default mongoose.model('Question', schema);
