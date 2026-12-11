/* =========================================================
   Seed script - fills MongoDB with demo data
   Run:  npm run seed          (wipes and re-creates everything)
   ========================================================= */
require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');

const User = require('../models/User');
const Tutor = require('../models/Tutor');
const Request = require('../models/Request');
const Review = require('../models/Review');
const Payment = require('../models/Payment');
const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const Notification = require('../models/Notification');
const Report = require('../models/Report');
// models added by the newer features - cleared too, so a re-seed never leaves records that point to deleted users / requests
const LearningTrack = require('../models/LearningTrack');
const TutorPromise = require('../models/TutorPromise');
const ClassNote = require('../models/ClassNote');
const GuardianPass = require('../models/GuardianPass');
const EscrowSession = require('../models/EscrowSession');
const Certificate = require('../models/Certificate');

const PASS = '123456';   // every demo account uses this password

const TUTORS = [
  { name: 'Nusrat Jahan',   g: 'f', subject: 'Mathematics', more: [{ subject: 'Physics', grades: 'Class 6-10' }], grades: [6, 12], fee: 5000, location: 'Mirpur',    modes: ['Offline', 'Online'], exp: 3, edu: 'BSc in CSE, University of Dhaka',           completed: 24, response: 95, days: ['Mon', 'Wed', 'Fri'] },
  { name: 'Tanvir Ahmed',   g: 'm', subject: 'Physics',     more: [],                                            grades: [8, 12], fee: 4500, location: 'Dhanmondi', modes: ['Online'],            exp: 4, edu: 'BSc in Physics, University of Dhaka',       completed: 31, response: 92, days: ['Sat', 'Sun', 'Tue'] },
  { name: 'Sadia Rahman',   g: 'f', subject: 'English',     more: [],                                            grades: [5, 10], fee: 4000, location: 'Uttara',    modes: ['Online'],            exp: 3, edu: 'BA in English, Dhaka University',           completed: 18, response: 97, days: ['Sun', 'Tue', 'Thu'] },
  { name: 'Fahim Hasan',    g: 'm', subject: 'ICT',         more: [],                                            grades: [9, 12], fee: 3500, location: 'Gulshan',   modes: ['Online'],            exp: 5, edu: 'BSc in CSE, BUET',                          completed: 42, response: 94, days: ['Mon', 'Wed', 'Fri'] },
  { name: 'Mitu Akter',     g: 'f', subject: 'Chemistry',   more: [{ subject: 'Biology', grades: 'Class 8-10' }], grades: [8, 12], fee: 3800, location: 'Mirpur',    modes: ['Offline'],           exp: 2, edu: 'BSc in Chemistry, Jahangirnagar University', completed: 12, response: 90, days: ['Sat', 'Sun', 'Tue'], status: 'pending' },
  { name: 'Rafiq Islam',    g: 'm', subject: 'Physics',     more: [],                                            grades: [8, 12], fee: 3200, location: 'Mirpur',    modes: ['Offline', 'Online'], exp: 2, edu: 'BSc in Physics, Dhaka College',             completed: 9,  response: 88, days: ['Sun', 'Tue', 'Thu'], status: 'pending' },
  { name: 'Arif Hossain',   g: 'm', subject: 'English',     more: [],                                            grades: [5, 9],  fee: 3000, location: 'Uttara',    modes: ['Online'],            exp: 1, edu: 'BA in English, National University',       completed: 7,  response: 85, days: ['Mon', 'Wed', 'Fri'], status: 'pending' },
  { name: 'Farhana Yesmin', g: 'f', subject: 'Biology',     more: [],                                            grades: [9, 12], fee: 4200, location: 'Dhanmondi', modes: ['Offline'],           exp: 4, edu: 'MBBS, Dhaka Medical College',               completed: 22, response: 96, days: ['Sat', 'Sun', 'Tue'] },
  { name: 'Imran Khan',     g: 'm', subject: 'Mathematics', more: [{ subject: 'Physics', grades: 'Class 9-12' }], grades: [9, 12], fee: 6000, location: 'Gulshan',   modes: ['Offline', 'Online'], exp: 6, edu: 'BSc in EEE, BUET',                          completed: 36, response: 93, days: ['Sun', 'Tue', 'Thu'], featured: true },
  { name: 'Tasnim Jahan',   g: 'f', subject: 'ICT',         more: [],                                            grades: [8, 12], fee: 3600, location: 'Mirpur',    modes: ['Online'],            exp: 2, edu: 'BSc in CSE, East West University',          completed: 14, response: 91, days: ['Mon', 'Wed', 'Fri'] },
  { name: 'Rakib Hasan',    g: 'm', subject: 'Chemistry',   more: [],                                            grades: [8, 12], fee: 2800, location: 'Uttara',    modes: ['Offline'],           exp: 1, edu: 'BSc in Chemistry, Dhaka College',           completed: 5,  response: 82, days: ['Sat', 'Sun', 'Tue'], status: 'rejected' },
  { name: 'Sumaiya Akter',  g: 'f', subject: 'English',     more: [{ subject: 'Bangla', grades: 'Class 5-8' }],   grades: [5, 10], fee: 5500, location: 'Dhanmondi', modes: ['Offline', 'Online'], exp: 5, edu: 'MA in English, University of Dhaka',       completed: 33, response: 98, days: ['Sun', 'Tue', 'Thu'], featured: true }
];

const STUDENTS = [
  { name: 'Tanvir Rahman', g: 'm', grade: 10, location: 'Mirpur' },
  { name: 'Rakib Ahmed',   g: 'm', grade: 9,  location: 'Dhanmondi' },
  { name: 'Sadia Islam',   g: 'f', grade: 12, location: 'Uttara' },
  { name: 'Anika Rahman',  g: 'f', grade: 8,  location: 'Mirpur' }
];

const slug = n => n.toLowerCase().replace(/\s+/g, '.') ;
const REVIEW_TEXTS = [
  'Very good teacher. Explained concepts clearly!',
  'Highly recommend!',
  'Always on time and very patient with questions.',
  'My results improved a lot within two months.'
];

(async () => {
  await connectDB();
  // SAFETY: this script deletes EVERYTHING (users, promises, escrow, reports ...). Never do that by accident.
  if (!process.argv.includes('--force') && (await User.estimatedDocumentCount()) > 0) {
    console.log('\n⚠️  The database already has data, so the seed was SKIPPED and nothing was deleted.');
    console.log('   To wipe everything and start fresh on purpose, run:  npm run seed:reset\n');
    await mongoose.connection.close();
    process.exit(0);
  }
  console.log('🧹 Clearing old data...');
  await Promise.all([User, Tutor, Request, Review, Payment, Conversation, Message, Notification, Report,
    LearningTrack, TutorPromise, ClassNote, GuardianPass, EscrowSession, Certificate]
    .map(M => M.deleteMany({})));

  /* ---- admin ---- */
  const admin = await User.create({
    name: 'Admin User', email: 'admin@tutorconnect.com', password: PASS, role: 'admin', gender: 'm'
  });

  /* ---- students ---- */
  const students = [];
  for (const s of STUDENTS) {
    students.push(await User.create({
      name: s.name, email: `${slug(s.name)}@mail.com`, password: PASS,
      role: 'student', gender: s.g, grade: s.grade, location: s.location, phone: '017' + Math.floor(10000000 + Math.random() * 89999999)
    }));
  }

  /* ---- tutors ---- */
  const tutors = [];
  for (const t of TUTORS) {
    const user = await User.create({
      name: t.name, email: `${slug(t.name)}@mail.com`, password: PASS,
      role: 'tutor', gender: t.g, location: t.location, phone: '018' + Math.floor(10000000 + Math.random() * 89999999)
    });
    const status = t.status || 'approved';
    tutors.push(await Tutor.create({
      user: user._id,
      subject: t.subject, moreSubjects: t.more, categories: ['Bangla Version', 'English Version'],
      grades: { min: t.grades[0], max: t.grades[1] },
      fee: t.fee, location: t.location, modes: t.modes,
      experience: t.exp, education: t.edu, university: t.edu.split(', ').pop(),
      bio: `Passionate about teaching ${t.subject}. ${t.exp} years of experience with weekly progress checks.`,
      availability: t.days.map(d => ({ day: d, from: '19:00', to: '21:00' })),
      verification: {
        status,
        identity: status === 'approved',
        qualification: status === 'approved',
        certificate: status === 'approved',
        reviewedAt: status === 'approved' ? new Date() : undefined,
        reviewedBy: status === 'approved' ? admin._id : undefined
      },
      completed: t.completed, responseRate: t.response, featured: !!t.featured
    }));
  }

  /* ---- requests ---- */
  const statuses = ['pending', 'accepted', 'active', 'completed'];
  const requests = [];
  for (let i = 0; i < 12; i++) {
    const st = students[i % students.length];
    const tu = tutors[i % tutors.length];
    requests.push(await Request.create({
      student: st._id, tutor: tu._id,
      subject: tu.subject, grade: st.grade, location: st.location,
      budget: tu.fee + 500, mode: 'Offline',
      days: ['Sun', 'Tue', 'Thu'], preferredTime: { from: '19:00', to: '21:00' },
      note: 'Looking for a regular batch, 3 days a week.',
      status: statuses[i % statuses.length],
      matchScore: 70 + (i * 3) % 30
    }));
  }

  /* ---- reviews (only for active/completed) ---- */
  let ri = 0;
  for (const r of requests.filter(x => ['active', 'completed'].includes(x.status))) {
    await Review.create({
      tutor: r.tutor, student: r.student, request: r._id,
      teaching: 5, communication: 4 + (ri % 2), punctuality: 5,
      text: REVIEW_TEXTS[ri++ % REVIEW_TEXTS.length]
    });
  }

  /* ---- payments (spread over the last 60 days for the revenue chart) ---- */
  const rate = Number(process.env.PLATFORM_COMMISSION || 5);
  let n = 0;
  for (const r of requests.filter(x => ['active', 'completed'].includes(x.status))) {
    const tu = tutors.find(t => String(t._id) === String(r.tutor));
    const fee = tu.fee;
    const commission = Math.round(fee * rate / 100);
    const when = new Date(Date.now() - (n * 5 + 1) * 24 * 60 * 60 * 1000);
    const pay = await Payment.create({
      student: r.student, tutor: tu._id, request: r._id,
      fee, commissionRate: rate, commission, tutorEarning: fee - commission, total: fee + commission,
      method: ['bKash', 'Nagad', 'Rocket'][n % 3], status: 'paid',
      trxId: 'TCSEED' + (1000 + n)
    });
    // back-date it so the admin revenue chart has a real curve
    await Payment.updateOne({ _id: pay._id }, { $set: { createdAt: when, updatedAt: when } }, { timestamps: false });
    await Tutor.findByIdAndUpdate(tu._id, { $inc: { totalEarning: fee - commission } });
    n++;
  }

  /* ---- one demo conversation ---- */
  const convo = await Conversation.create({ participants: [students[0]._id, tutors[0].user] });
  await Message.create({ conversation: convo._id, sender: students[0]._id, text: "Hi! I'm interested in your tuition classes. Can you tell me about your availability?" });
  const last = await Message.create({ conversation: convo._id, sender: tutors[0].user, text: "Sure! I'm available on Mon, Wed, Fri from 7 PM to 9 PM." });
  convo.lastMessage = { text: last.text, sender: tutors[0].user, at: last.createdAt };
  await convo.save();

  /* ---- notifications ---- */
  await Notification.create({ user: students[0]._id, type: 'request', title: 'Request accepted', text: 'Nusrat Jahan accepted your tuition request.' });
  await Notification.create({ user: tutors[0].user, type: 'review', title: 'New review', text: 'You received a 5/5 rating.' });

  /* ---- sample user reports (so the admin Reports page is not empty) ---- */
  if (tutors.length > 3 && students.length > 2) {
    await Report.create({ reporter: students[0]._id, against: tutors[2].user, reason: 'no show', details: 'The tutor did not join the agreed class twice this week and did not inform me.' });
    await Report.create({ reporter: students[1]._id, against: tutors[3].user, reason: 'misbehaviour', details: 'Rude behaviour during the trial class.', status: 'reviewing' });
    await Report.create({ reporter: tutors[0].user, against: students[2]._id, reason: 'fraud', details: 'Student asked to pay outside the platform.', status: 'resolved', adminNote: 'Warning sent to the student.' });
    await Report.create({ reporter: students[2]._id, against: tutors[1].user, reason: 'fake profile', details: 'Profile photo does not look real.', status: 'dismissed', adminNote: 'Documents verified, profile is genuine.' });
  }

  // review ratings are recalculated in the background after each save - wait for them so the exit below can't cut them off
  await Promise.all(tutors.map(t => Review.recalc(t._id)));

  console.log(`
✅ Seed complete
   Admin   : admin@tutorconnect.com / ${PASS}
   Student : ${students[0].email} / ${PASS}
   Tutor   : ${tutors[0].user ? 'nusrat.jahan@mail.com' : ''} / ${PASS}
   ${tutors.length} tutors, ${students.length} students, ${requests.length} requests, ${n} payments
`);
  await mongoose.connection.close();
  process.exit(0);
})().catch(err => { console.error('Seed failed:', err); process.exit(1); });
