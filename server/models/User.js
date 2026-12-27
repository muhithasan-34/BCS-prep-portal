import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 60 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 120 },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: ['candidate', 'admin'], default: 'candidate' },
  sessionVersion: { type: Number, default: 0 }, // raised to log out every device
  studiedTopics: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Topic' }],
  activeDays: [String], // Dhaka dates (YYYY-MM-DD), used for the study streak
}, { timestamps: true });

schema.methods.toPublic = function toPublic() {
  return { id: this.id, name: this.name, email: this.email, role: this.role };
};
export default mongoose.model('User', schema);
