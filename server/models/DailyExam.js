import mongoose from 'mongoose';

export default mongoose.model('DailyExam', new mongoose.Schema({
  dateKey: { type: String, required: true, unique: true }, // Dhaka date, YYYY-MM-DD
  type: { type: String, enum: ['topic', 'full'], required: true },
  title: { type: String, required: true },
  titleEn: String,
  version: { type: Number, default: 1 }, // see VERSION in services/dailyExams.js
  topics: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Topic' }],
  questions: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Question' }],
  durationMin: { type: Number, required: true },
  negativeMark: { type: Number, default: 0.5 },
}));
