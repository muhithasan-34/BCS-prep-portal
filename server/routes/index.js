import { Router } from 'express';
import { isIP } from 'node:net';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import mongoose from 'mongoose';
import { langOf, say } from '../config/messages.js';
import * as auth from '../controllers/authController.js';
import * as syllabus from '../controllers/syllabusController.js';
import * as questions from '../controllers/questionController.js';
import * as attempts from '../controllers/attemptController.js';
import * as exams from '../controllers/examController.js';
import * as progress from '../controllers/progressController.js';
import * as papers from '../controllers/paperController.js';
import * as account from '../controllers/accountController.js';
import * as reports from '../controllers/reportController.js';
import * as admin from '../controllers/adminController.js';
import { requireAdmin, requireUser } from '../middleware/auth.js';

const r = Router();
// Behind Vercel every request comes from Vercel's own address; it passes the visitor's address in this header.
const visitor = (req) => {
  const ip = process.env.BEHIND_VERCEL === '1' && req.get('x-vercel-forwarded-for')?.split(',')[0].trim();
  return ipKeyGenerator(ip && isIP(ip) ? ip : req.ip);
};
const limit = (minutes, max, key, extra) => rateLimit({ windowMs: minutes * 60e3, limit: max, standardHeaders: true, legacyHeaders: false, keyGenerator: visitor, message: (req) => ({ error: say(langOf(req), key) }), ...extra });
const authLimit = limit(15, 30, 'tooManyTries', { skipSuccessfulRequests: true });
// Also per account, so changing address does not allow endless password guesses.
const accountLimit = limit(15, 50, 'tooManyTries', { skipSuccessfulRequests: true, keyGenerator: (req) => `account:${String(req.body?.email ?? '').trim().toLowerCase().slice(0, 120)}` });

// For uptime checks: 200 only while the database answers.
r.get('/health', (_req, res) => { const ok = mongoose.connection.readyState === 1; res.status(ok ? 200 : 503).json({ ok }); });
r.use(limit(1, 600, 'tooFast'));

r.post('/auth/register', authLimit, auth.register);
r.post('/auth/login', authLimit, accountLimit, auth.login);
r.post('/auth/logout', auth.logout);
r.get('/syllabus', syllabus.syllabus);

r.use(requireUser);
r.get('/auth/me', auth.me);
r.put('/account', account.updateProfile);
r.put('/account/password', authLimit, account.changePassword);
r.delete('/account', authLimit, account.remove);
r.get('/topics/:slug', syllabus.topic);
r.put('/topics/:slug/studied', syllabus.setStudied);
r.get('/topics/:slug/questions', questions.byTopic);
r.post('/questions/:id/check', questions.check);
r.put('/questions/:id/bookmark', questions.bookmark);
r.post('/questions/:id/report', reports.create);
r.get('/papers', papers.list);
r.get('/papers/:no', papers.show);
r.get('/notebook', questions.notebook);
r.get('/attempts', attempts.list);
r.post('/attempts', attempts.create);
r.get('/attempts/:id', attempts.show);
r.put('/attempts/:id/answers', attempts.saveAnswers);
r.post('/attempts/:id/submit', attempts.submit);
r.get('/exams', exams.schedule);
r.get('/exams/:id/leaderboard', exams.leaderboard);
r.get('/progress', progress.progress);

r.use('/admin', requireAdmin);
r.get('/admin/questions', admin.list);
r.post('/admin/questions', admin.create);
r.put('/admin/questions/:id', admin.update);
r.delete('/admin/questions/:id', admin.remove);
r.get('/admin/reports', reports.list);
r.put('/admin/reports/:id', reports.resolve);
r.post('/admin/import', admin.importCsv);
r.get('/admin/template', admin.template);
export default r;
