// Every message the API can send, as [Bangla, English]. HttpError carries the key; errorHandler picks the language.
export const messages = {
  loginFirst: ['আগে লগইন করুন', 'Please log in first'],
  adminOnly: ['এই অংশ শুধু অ্যাডমিনের জন্য', 'Only an admin can open this'],
  notFound: ['{what} পাওয়া যায়নি', '{what} was not found'],
  tooManyTries: ['অনেকবার চেষ্টা হয়েছে। ১৫ মিনিট পর আবার চেষ্টা করুন।', 'Too many attempts. Try again in 15 minutes.'],
  tooFast: ['খুব দ্রুত অনেক অনুরোধ এসেছে। এক মিনিট পর আবার চেষ্টা করুন।', 'Too many requests. Try again in a minute.'],
  tooLarge: ['ফাইলটি অনেক বড়', 'The file is too large'],
  badRequest: ['অনুরোধটি ঠিক নয়', 'The request is not valid'],
  serverError: ['সার্ভারে সমস্যা হয়েছে। একটু পরে আবার চেষ্টা করুন।', 'The server had a problem. Try again shortly.'],
  // Accounts
  badName: ['নাম ২ থেকে ৬০ অক্ষরের মধ্যে দিন', 'Use 2 to 60 characters for the name'],
  badEmail: ['সঠিক ইমেইল ঠিকানা দিন', 'Enter a valid email address'],
  shortPassword: ['পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের দিন', 'Use at least 8 characters for the password'],
  longPassword: ['পাসওয়ার্ডটি খুব বড়, ছোট করুন', 'The password is too long'],
  emailTaken: ['এই ইমেইলে আগে থেকেই অ্যাকাউন্ট আছে। লগইন করুন।', 'An account with this email already exists. Log in instead.'],
  badLogin: ['ইমেইল বা পাসওয়ার্ড মেলেনি', 'The email or password is not correct'],
  badCurrent: ['বর্তমান পাসওয়ার্ড মেলেনি', 'The current password is not correct'],
  lastAdmin: ['আপনি একমাত্র অ্যাডমিন, তাই অ্যাকাউন্টটি মোছা যাবে না', 'You are the only admin, so this account cannot be deleted'],
  // Papers and answers
  chooseOne: ['একটি উত্তর বেছে নিন', 'Choose one answer'],
  examNotOpen: ['এই পরীক্ষা এখনো শুরু হয়নি', 'This exam has not opened yet'],
  examTaken: ['আজকের পরীক্ষা আপনি আগেই দিয়েছেন', 'You have already taken today’s exam'],
  badKind: ['কুইজের ধরন ঠিক নয়', 'Unknown kind of quiz'],
  noQuestions: ['এখানে এখনো কোনো প্রশ্ন নেই', 'There are no questions here yet'],
  badAnswers: ['উত্তরের তালিকা ঠিক নয়', 'The list of answers is not valid'],
  timeUp: ['সময় শেষ, উত্তর জমা হয়ে গেছে', 'Time is up and the paper has been submitted'],
  badReason: ['কী সমস্যা তা বেছে নিন', 'Choose what is wrong'],
  // Question bank
  noTopic: ['টপিক “{slug}” পাওয়া যায়নি', 'Topic “{slug}” was not found'],
  needText: ['প্রশ্ন লিখুন', 'Write the question'],
  badOptions: ['চারটি আলাদা অপশন দিন', 'Give four different options'],
  badKey: ['সঠিক উত্তর হিসেবে ক, খ, গ, ঘ বা a, b, c, d দিন', 'Give the correct answer as a, b, c, d or ক, খ, গ, ঘ'],
  needExplanation: ['ব্যাখ্যা লিখুন', 'Write the explanation'],
  badBcsNo: ['বিসিএস নম্বর ১ থেকে ৯৯ এর মধ্যে দিন', 'The BCS number must be from 1 to 99'],
  tooLong: ['লেখাটি খুব বড়', 'The text is too long'],
  needCsv: ['CSV ফাইল দিন', 'Choose a CSV file'],
  badCsv: ['CSV পড়া যায়নি (লাইন {line})', 'The CSV could not be read (line {line})'],
  emptyCsv: ['CSV ফাইলে কোনো প্রশ্ন নেই', 'The CSV has no questions'],
  missingColumns: ['এই কলামগুলো নেই: {list}', 'These columns are missing: {list}'],
  bigCsv: ['একবারে সর্বোচ্চ ৩০০০ প্রশ্ন দিন', 'Import at most 3000 questions at a time'],
};
const things = {
  item: ['তথ্য', 'The item'], address: ['ঠিকানা', 'The address'], question: ['প্রশ্ন', 'The question'], topic: ['টপিক', 'The topic'],
  subject: ['বিষয়', 'The subject'], exam: ['পরীক্ষা', 'The exam'], quiz: ['কুইজ', 'The quiz'], paper: ['প্রশ্নপত্র', 'The paper'], report: ['অভিযোগ', 'The report'],
};
export const langOf = (req) => (/^en\b/i.test(req.get('accept-language') || '') ? 'en' : 'bn');
export function say(lang, key, vars = {}) {
  const i = lang === 'en' ? 1 : 0;
  return (messages[key]?.[i] ?? key).replace(/\{(\w+)\}/g, (_, k) => (k === 'what' ? things[vars.what]?.[i] : vars[k]) ?? '');
}
