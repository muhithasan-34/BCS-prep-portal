import jwt from 'jsonwebtoken';
import { JWT_SECRET, isProduction } from '../config/env.js';
import { User } from '../models/index.js';
import { HttpError } from './errors.js';

const COOKIE = 'bcs_session';
const WEEK = 7 * 864e5;
const opts = { httpOnly: true, sameSite: 'lax', secure: isProduction, path: '/' };

export const startSession = (res, user) =>
  res.cookie(COOKIE, jwt.sign({ sub: user.id, v: user.sessionVersion }, JWT_SECRET, { expiresIn: '7d' }), { ...opts, maxAge: WEEK });
export const endSession = (res) => res.clearCookie(COOKIE, opts);

export async function requireUser(req, _res, next) {
  let token;
  try { token = jwt.verify(req.cookies[COOKIE] || '', JWT_SECRET, { algorithms: ['HS256'] }); } catch { /* handled below */ }
  req.user = token && await User.findById(token.sub);
  if (!req.user || (token.v ?? 0) !== req.user.sessionVersion) throw new HttpError(401, 'loginFirst');
  next();
}
export function requireAdmin(req, _res, next) {
  if (req.user.role !== 'admin') throw new HttpError(403, 'adminOnly');
  next();
}
