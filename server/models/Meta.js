import mongoose from 'mongoose';

// Small facts about the database itself, such as which built-in content it already holds.
export default mongoose.model('Meta', new mongoose.Schema({ _id: String, value: String }));
