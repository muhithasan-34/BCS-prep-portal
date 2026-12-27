import mongoose from 'mongoose';

export default mongoose.model('Topic', new mongoose.Schema({
  slug: { type: String, required: true, unique: true },
  subject: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', required: true, index: true },
  name: { type: String, required: true },
  syllabus: { type: String, required: true },
  guide: { type: String, required: true },
  points: [String],
  nameEn: String,
  syllabusEn: String,
  guideEn: String,
  pointsEn: [String],
  order: { type: Number, required: true },
}));
