import mongoose from 'mongoose';

export default mongoose.model('Subject', new mongoose.Schema({
  slug: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  nameEn: String,
  short: { type: String, required: true },
  shortEn: String,
  marks: { type: Number, required: true },
  order: { type: Number, required: true },
}));
