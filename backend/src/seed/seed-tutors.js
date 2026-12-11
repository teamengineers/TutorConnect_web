/* Adds 1000 demo tutors (with photos + Genius / Verified / New badges).  npm run seed:tutors
   Safe to re-run: it only removes tutors it created before (emails t###@seed.tutorconnect.com). */
const bcrypt = require('bcryptjs');
const connectDB = require('../config/db');
const User = require('../models/User');
const Tutor = require('../models/Tutor');
const { CATEGORIES } = require('../models/TuitionRequest');

const N = Number(process.env.TUTORS || 1000);
const M = ['Rahim', 'Karim', 'Tanvir', 'Imran', 'Fahim', 'Arif', 'Rakib', 'Sabbir', 'Nayeem', 'Mahmud', 'Shakil', 'Hasan', 'Jubayer', 'Tareq', 'Mehedi', 'Rafiq', 'Zahid', 'Sourav', 'Anik', 'Nabil', 'Ashik', 'Rubel', 'Shohel', 'Faisal', 'Emon'];
const F = ['Nusrat', 'Sadia', 'Mitu', 'Farhana', 'Tasnim', 'Sumaiya', 'Anika', 'Rima', 'Jannat', 'Mahfuza', 'Tamanna', 'Lamia', 'Nabila', 'Sharmin', 'Priya', 'Mou', 'Ritu', 'Shirin', 'Afia', 'Maliha', 'Sanjida', 'Rubaiya', 'Nishat', 'Tania', 'Orpa'];
const L = ['Ahmed', 'Rahman', 'Hossain', 'Islam', 'Khan', 'Akter', 'Jahan', 'Chowdhury', 'Uddin', 'Sarker', 'Mia', 'Begum', 'Hasan', 'Karim', 'Sultana', 'Talukder', 'Mondal', 'Biswas', 'Roy', 'Das'];
const AREAS = ['Mirpur', 'Dhanmondi', 'Uttara', 'Gulshan', 'Banani', 'Mohammadpur', 'Badda', 'Rampura', 'Motijheel', 'Bashundhara', 'Chattogram', 'Sylhet', 'Rajshahi', 'Khulna', 'Cumilla'];
const UNIS = ['University of Dhaka', 'BUET', 'Jahangirnagar University', 'Dhaka College', 'North South University', 'BRAC University', 'East West University', 'Rajshahi University', 'SUST', 'Chittagong University'];
// subject -> categories it is taught in
const SUBJECTS = [
  ['Mathematics', ['Bangla Version', 'English Version', 'English Medium (Cambridge Curriculum)', 'English Medium (Edexcel Curriculum)']],
  ['Physics', ['Bangla Version', 'English Version', 'English Medium (Cambridge Curriculum)', 'English Medium (Edexcel Curriculum)']],
  ['Chemistry', ['Bangla Version', 'English Version', 'English Medium (Cambridge Curriculum)']],
  ['Biology', ['Bangla Version', 'English Version', 'English Medium (Edexcel Curriculum)']],
  ['English', ['Bangla Version', 'English Version', 'English Medium (Cambridge Curriculum)']],
  ['Bangla', ['Bangla Version', 'Madrasa Curriculum']],
  ['ICT', ['Bangla Version', 'English Version', 'Professional Growth & skill Development']],
  ['Arabic & Islamic Studies', ['Madrasa Curriculum', 'Religious Studies']],
  ['Quran Recitation', ['Religious Studies', 'Madrasa Curriculum']],
  ['Drawing & Painting', ['Arts']],
  ['Music', ['Arts']],
  ['IELTS', ['IELTS Preparation']],
  ['Spoken English', ['IELTS Preparation', 'Professional Growth & skill Development']],
  ['Web Development', ['Professional Growth & skill Development']],
  ['Graphic Design', ['Professional Growth & skill Development', 'Arts']]
];
const pick = (a, i) => a[i % a.length];
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const rf = (a, b) => +(a + Math.random() * (b - a)).toFixed(1);
const DAYS = ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri'];

(async () => {
  await connectDB();
  // SAFETY: re-seeding replaces the 1000 demo tutors with NEW ids, which orphans their requests, promises, escrow ...
  if (!process.argv.includes('--force') && await User.exists({ email: /^t\d+@seed\.tutorconnect\.com$/ })) {
    console.log('⚠️  Demo tutors already exist - skipped so nothing is lost. (Force: npm run seed:reset)');
    await require('mongoose').connection.close();
    process.exit(0);
  }
  const old = await User.find({ email: /^t\d+@seed\.tutorconnect\.com$/ }).select('_id');
  if (old.length) {
    await Tutor.deleteMany({ user: { $in: old.map(u => u._id) } });
    await User.deleteMany({ _id: { $in: old.map(u => u._id) } });
    console.log(`🧹 removed ${old.length} previously seeded tutors`);
  }
  const hash = await bcrypt.hash('123456', 10);
  const users = [];
  const meta = [];
  for (let i = 0; i < N; i++) {
    const g = i % 2 ? 'f' : 'm';
    const name = `${pick(g === 'f' ? F : M, rnd(0, 99))} ${pick(L, rnd(0, 99))}`;
    const loc = pick(AREAS, rnd(0, 99));
    users.push({
      name, email: `t${i + 1}@seed.tutorconnect.com`, password: hash, role: 'tutor', gender: g, location: loc,
      phone: '018' + rnd(10000000, 99999999)
    });
    meta.push({ g, loc });
  }
  const created = await User.insertMany(users);

  const tutors = created.map((u, i) => {
    const [subject, cats] = SUBJECTS[i % SUBJECTS.length];
    const kind = i % 100 < 15 ? 'genius' : i % 100 < 40 ? 'new' : 'verified';   // 15% genius, 25% new, 60% verified
    const uni = pick(UNIS, rnd(0, 99));
    const exp = kind === 'new' ? rnd(0, 2) : rnd(1, 10);
    const slots = DAYS.slice().sort(() => Math.random() - .5).slice(0, rnd(2, 5)).map(d => ({ day: d, from: pick(['16:00', '17:00', '18:00', '19:00'], rnd(0, 3)), to: pick(['20:00', '21:00', '22:00'], rnd(0, 2)) }));
    const approved = kind !== 'new' || Math.random() < .15;
    const t = {
      user: u._id, subject, categories: cats.slice(0, rnd(1, cats.length)),
      grades: { min: rnd(1, 8), max: rnd(9, 12) }, fee: rnd(15, 90) * 100, location: meta[i].loc,
      modes: pick([['Online'], ['Offline'], ['Online', 'Offline']], rnd(0, 2)),
      experience: exp, education: `${pick(['BSc', 'MSc', 'BA', 'MA', 'BBA'], rnd(0, 4))} in ${subject}, ${uni}`, university: uni,
      bio: `${subject} tutor with ${exp || 'fresh'} ${exp ? 'years of' : 'energy and a modern approach to'} teaching. Weekly progress checks and clear doubt-solving sessions.`,
      availability: slots,
      verification: { status: approved ? 'approved' : 'pending', identity: approved, qualification: approved, certificate: approved },
      featured: kind === 'genius' && Math.random() < .2
    };
    if (kind === 'genius') Object.assign(t, { rating: rf(4.8, 5), reviewsCount: rnd(15, 120), completed: rnd(25, 90), responseRate: rnd(95, 100) });
    else if (kind === 'verified') Object.assign(t, { rating: rf(3.8, 4.7), reviewsCount: rnd(2, 40), completed: rnd(2, 40), responseRate: rnd(80, 96) });
    else Object.assign(t, { rating: 0, reviewsCount: 0, completed: 0, responseRate: rnd(70, 90), createdAt: new Date(Date.now() - rnd(1, 25) * 864e5) });
    return t;
  });
  await Tutor.insertMany(tutors);
  console.log(`✅ ${tutors.length} tutors added (login t1@seed.tutorconnect.com / 123456)`);
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
