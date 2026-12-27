import bcrypt from 'bcryptjs';
import { User } from '../models/index.js';
import { HttpError } from '../middleware/errors.js';
import { endSession, startSession } from '../middleware/auth.js';

export const str = (v) => (typeof v === 'string' ? v.trim() : '');
export function checkName(name) { if (name.length < 2 || name.length > 60) throw new HttpError(400, 'badName'); }
export function checkPassword(p) {
  if (p.length < 8) throw new HttpError(400, 'shortPassword');
  if (Buffer.byteLength(p) > 72) throw new HttpError(400, 'longPassword'); // bcrypt ignores anything past 72 bytes
}
export const hashPassword = (p) => bcrypt.hash(p, 11);

export async function register(req, res) {
  const name = str(req.body?.name), email = str(req.body?.email).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  checkName(name);
  if (email.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, 'badEmail');
  checkPassword(password);
  // The first account on a new installation manages the question bank.
  const role = await User.exists({}) ? 'candidate' : 'admin';
  let user;
  try { user = await User.create({ name, email, passwordHash: await hashPassword(password), role }); }
  catch (e) { if (e.code === 11000) throw new HttpError(409, 'emailTaken'); throw e; }
  startSession(res, user);
  res.status(201).json({ user: user.toPublic() });
}

const DUMMY = bcrypt.hashSync('no-such-user', 11);
export async function login(req, res) {
  const email = str(req.body?.email).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const user = email && await User.findOne({ email }).select('+passwordHash');
  const ok = await bcrypt.compare(password, user ? user.passwordHash : DUMMY);
  if (!user || !ok) throw new HttpError(401, 'badLogin');
  startSession(res, user);
  res.json({ user: user.toPublic() });
}
export function logout(_req, res) { endSession(res); res.json({ ok: true }); }
export function me(req, res) { res.json({ user: req.user.toPublic() }); }
