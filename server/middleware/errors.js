import mongoose from 'mongoose';
import { langOf, messages, say } from '../config/messages.js';

export class HttpError extends Error {
  constructor(status, key, vars) { super(key); this.status = status; this.key = key; this.vars = vars; }
}
export const notFound = (what) => new HttpError(404, 'notFound', { what });
export function objectId(value, what = 'item') {
  if (typeof value !== 'string' || !/^[a-f\d]{24}$/i.test(value)) throw notFound(what);
  return new mongoose.Types.ObjectId(value);
}

// A model reports its own message key (see Question.options); any other failed rule means a field was too long.
export const modelKey = (err) => { const m = Object.values(err.errors)[0].message; return m in messages ? m : 'tooLong'; };

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, _next) {
  let { status, key, vars } = err;
  if (err instanceof mongoose.Error.ValidationError) { status = 400; key = modelKey(err); }
  else if (!(err instanceof HttpError)) {
    if (status >= 400 && status < 500) key = status === 413 ? 'tooLarge' : 'badRequest';
    else { console.error(err); status = 500; key = 'serverError'; }
  }
  res.status(status).json({ error: say(langOf(req), key, vars) });
}
