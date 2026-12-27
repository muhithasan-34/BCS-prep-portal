import bcrypt from 'bcryptjs';
import { Attempt, QuestionStat, Report, User } from '../models/index.js';
import { HttpError } from '../middleware/errors.js';
import { endSession, startSession } from '../middleware/auth.js';
import { checkName, checkPassword, hashPassword, str } from './authController.js';

const text = (v) => (typeof v === 'string' ? v : '');
async function confirmPassword(id, password) {
  const user = await User.findById(id).select('+passwordHash');
  if (!await bcrypt.compare(text(password), user.passwordHash)) throw new HttpError(400, 'badCurrent');
  return user;
}

export async function updateProfile(req, res) {
  const name = str(req.body?.name);
  checkName(name);
  req.user.name = name;
  await req.user.save();
  res.json({ user: req.user.toPublic() });
}

// Raising sessionVersion ends every other session; this device gets a fresh one.
export async function changePassword(req, res) {
  const user = await confirmPassword(req.user._id, req.body?.current);
  checkPassword(text(req.body?.password));
  user.passwordHash = await hashPassword(req.body.password);
  user.sessionVersion += 1;
  await user.save();
  startSession(res, user);
  res.json({ ok: true });
}

export async function remove(req, res) {
  const user = await confirmPassword(req.user._id, req.body?.password);
  if (user.role === 'admin' && await User.countDocuments({ role: 'admin' }) === 1) throw new HttpError(409, 'lastAdmin');
  await Promise.all([Attempt, QuestionStat, Report].map((m) => m.deleteMany({ user: user._id })));
  await user.deleteOne();
  endSession(res);
  res.json({ ok: true });
}
