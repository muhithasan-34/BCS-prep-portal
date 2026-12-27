// npm run reset-password -- candidate@example.com
// For someone who forgot their password: sets a new random one, prints it once, and logs out all their devices.
import crypto from 'node:crypto';
import { connectDb, disconnectDb } from '../config/db.js';
import { hashPassword } from '../controllers/authController.js';
import { User } from '../models/index.js';

const email = String(process.argv[2] || '').trim().toLowerCase();
if (!email) { console.error('Usage: npm run reset-password -- someone@example.com'); process.exit(1); }
await connectDb();
const user = await User.findOne({ email });
if (user) {
  const password = crypto.randomBytes(9).toString('base64url');
  user.passwordHash = await hashPassword(password);
  user.sessionVersion += 1;
  await user.save();
  console.log(`New password for ${email}: ${password}\nAsk them to change it on the Account page.`);
} else { console.error(`No account uses ${email}.`); process.exitCode = 1; }
await disconnectDb();
