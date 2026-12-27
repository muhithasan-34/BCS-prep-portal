import fs from 'node:fs';
import path from 'node:path';
import { DATA, cells } from './parse.js';

// Year each preliminary test was held.
export const PAPER_YEARS = { 46: 2024, 45: 2023, 44: 2022, 43: 2021, 42: 2021, 41: 2021, 40: 2019, 39: 2018, 38: 2017, 37: 2016, 36: 2016, 35: 2015,
  34: 2013, 33: 2012, 32: 2012, 31: 2011, 30: 2010, 29: 2009, 28: 2008, 27: 2005, 26: 2004, 25: 2004, 24: 2003, 23: 2001, 22: 2001, 21: 1999 };
// Before version 2.1 these exams used the numbers of a literature-only book. They now use the numbers of the
// exam paper, so their keys start with "paper" and the seeder retires the old "bcs" ones.
const RENUMBERED = (no) => (no >= 21 && no <= 37) || no === 39 || no === 42;
const KEYS = 'abcd';

// data/past/45.txt holds the 45th BCS. One line per question, options in the order of the exam paper:
//   number in paper | topic slug | question | a | b | c | d | correct letter | explanation
// A line starting with # is a note.
export function loadPapers() {
  const dir = path.join(DATA, 'past'), out = [];
  for (const file of fs.readdirSync(dir).filter((f) => /^\d+\.txt$/.test(f))) {
    const bcsNo = Number(file.slice(0, -4));
    fs.readFileSync(path.join(dir, file), 'utf8').split(/\r?\n/).forEach((raw, i) => {
      const line = raw.trim();
      if (!line || line.startsWith('#')) return;
      const c = cells(line), answerIndex = KEYS.indexOf(c[7]);
      const fail = (m) => { throw new Error(`past/${file}:${i + 1} ${m}: ${line}`); };
      if (c.length !== 9) fail(`needs 9 cells, got ${c.length}`);
      if (c[7].length !== 1 || answerIndex < 0) fail('the correct letter must be a, b, c or d');
      const paperQ = Number(c[0]);
      if (!(paperQ >= 1 && paperQ <= 200)) fail('bad question number');
      out.push({ topic: c[1], bcsNo, paperQ, text: c[2], options: c.slice(3, 7), answerIndex, explanation: c[8], factKey: `bcs${bcsNo}-${paperQ}`, seedKey: `${RENUMBERED(bcsNo) ? 'paper' : 'bcs'}|${bcsNo}|${paperQ}` });
    });
  }
  return out;
}

// data/jobs/social-2013.txt holds a government job exam outside the BCS. The first line names it:
//   @exam Bangla name | English name
// The other lines have the format of the BCS papers. Its questions carry the exam's name, never a BCS number.
export function loadJobs() {
  const dir = path.join(DATA, 'jobs'), out = [];
  if (!fs.existsSync(dir)) return out;
  for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.txt')).sort()) {
    const name = file.slice(0, -4);
    let exam;
    fs.readFileSync(path.join(dir, file), 'utf8').split(/\r?\n/).forEach((raw, i) => {
      const line = raw.trim();
      if (!line || line.startsWith('#')) return;
      if (line.startsWith('@exam ')) { const [bn, en] = cells(line.slice(6)); exam = { bn, en }; return; }
      const c = cells(line), answerIndex = c[7]?.length === 1 ? KEYS.indexOf(c[7]) : -1;
      if (!exam?.en || c.length !== 9 || answerIndex < 0) throw new Error(`jobs/${file}:${i + 1} is not a valid question: ${line}`);
      out.push({ topic: c[1], exam, text: c[2], options: c.slice(3, 7), answerIndex, explanation: c[8], factKey: `job-${name}-${c[0]}`, seedKey: `job|${name}|${c[0]}` });
    });
  }
  return out;
}

// Practice questions on current affairs and governance: topic | question | correct | wrong | wrong | wrong | explanation | as of
export function loadExtra() {
  const file = path.join(DATA, 'extra.txt');
  if (!fs.existsSync(file)) return [];
  return fs.readFileSync(file, 'utf8').split(/\r?\n/).filter((l) => l.trim() && !l.startsWith('#')).map((line) => {
    const c = cells(line);
    if (c.length < 7 || c.length > 8) throw new Error(`extra.txt needs 7 or 8 cells: ${line}`);
    return { topic: c[0], text: c[1], correct: c[2], distractors: c.slice(3, 6), explanation: c[6], ...(c[7] && { asOf: c[7] }) };
  });
}
