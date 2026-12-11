require('dotenv').config();
const mongoose = require('mongoose');
const TuitionRequest = require('../models/TuitionRequest');

const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/tutorconnect';

const TOTAL_JOBS = 1000;

// Category -> how many of the 1000 jobs belong to it (mirrors the real-world
// mix seen on the reference site: Bangla-medium requests dominate).
const CATEGORY_MIX = [
  { category: 'Bangla Version', count: 550 },
  { category: 'English Version', count: 200 },
  { category: 'English Medium (Cambridge Curriculum)', count: 80 },
  { category: 'English Medium (Edexcel Curriculum)', count: 50 },
  { category: 'Madrasa Curriculum', count: 30 },
  { category: 'Religious Studies', count: 30 },
  { category: 'Arts', count: 20 },
  { category: 'IELTS Preparation', count: 20 },
  { category: 'Professional Growth & skill Development', count: 20 },
];

const DISTRICT_AREAS = {
  'Dhaka': {
    thanas: ['Mirpur', 'Dhanmondi', 'Uttara Poshchim', 'Gendaria', 'Sabujbagh', 'Kadamtali', 'Shere-bangla nagar', 'Mohammadpur', 'Badda', 'Rampura'],
    areas: ['Mirpur-1', 'Mirpur-10', 'Dhanmondi-27', 'Uttara Sector 15', 'Road-07', 'শাহ আলী বাগ', 'আলোরণ', 'মধ্য বাসাবো', 'রায়েরবাগ', 'মদিনা বাগ', 'কৃষি প্রশিক্ষণ ইনস্টিটিউট', 'বাসাবো সরকারি গার্লস স্কুল', 'ষষ্ঠীতলা', 'ষষ্ঠীতলা মোড়'],
  },
  'Chattogram': { thanas: ['Panchlaish', 'Halishahar', 'Kotwali', 'Pahartali'], areas: ['GEC Circle', 'Agrabad', 'Nasirabad', 'Khulshi'] },
  'Sylhet': { thanas: ['Zindabazar', 'Ambarkhana', 'Shibganj'], areas: ['Zindabazar Point', 'Ambarkhana Circle', 'Shibganj Bazar'] },
  'Rajshahi': { thanas: ['Boalia', 'Motihar', 'Shah Makhdum'], areas: ['Shaheb Bazar', 'RU Campus Road', 'Uposhohor'] },
  'Khulna': { thanas: ['Khalishpur', 'Sonadanga', 'Daulatpur'], areas: ['Khalishpur Bazar', 'Sonadanga Bus Stand', 'Daulatpur College Road'] },
  'Gazipur': { thanas: ['Tongi', 'Konabari', 'Board Bazar'], areas: ['Tongi Station Road', 'Konabari Bazar', 'Board Bazar Circle'] },
  'Narayanganj': { thanas: ['Fatullah', 'Siddhirganj', 'Bandar'], areas: ['Fatullah Bazar', 'Siddhirganj Circle', 'Bandar Launch Ghat'] },
  'Cumilla': { thanas: ['Kotwali', 'Kandirpar'], areas: ['Kandirpar Circle', 'Rajganj Bazar'] },
};
const DISTRICTS = Object.keys(DISTRICT_AREAS);

const SUBJECT_POOL = [
  ['General Math', 'Higher Math', 'Physics', 'Chemistry', 'Biology'],
  ['All'],
  ['Science'],
  ['Physics', 'Higher-Math', 'General Math'],
  ['English', 'General Math'],
  ['Bangla', 'English', 'General Math'],
  ['Physics', 'Chemistry', 'Biology'],
  ['Accounting', 'Finance', 'Business Studies'],
  ['ICT', 'Programming'],
  ['English Spoken', 'IELTS'],
];

const CLASS_LEVELS = ['Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5', 'Class 6', 'Class 7', 'Class 8', 'Class 9', 'Class 10', 'SSC', 'HSC', 'O-Level', 'A-Level', 'Admission'];

function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
function randInt(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }

function generateJob(jobId, category) {
  const district = pick(DISTRICTS);
  const info = DISTRICT_AREAS[district];
  const thana = pick(info.thanas);
  const area = pick(info.areas);
  const landmark2 = pick(info.areas);

  const studentGender = Math.random() < 0.5 ? 'male' : 'female';
  const preferredTeacherGender = pick(['male teacher', 'female teacher', 'any teacher']);
  const classLevel = pick(CLASS_LEVELS);
  const subjects = pick(SUBJECT_POOL);

  const feeBase = randInt(3, 15) * 500; // 1500..7500 in steps of 500
  const negotiable = Math.random() < 0.25;
  const salaryMin = feeBase;
  const salaryMax = negotiable ? feeBase + randInt(1, 4) * 500 : feeBase;

  const daysPerWeek = randInt(3, 6);
  const hour = randInt(15, 20);
  const minute = pick(['00', '30']);

  const daysAgo = randInt(0, 60);
  const postedAt = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000);

  return {
    jobId,
    category,
    classLevel,
    subjects,
    tutoringType: Math.random() < 0.9 ? 'Home Tutoring' : 'Online',
    district,
    thana,
    area,
    landmark: `${landmark2} এর কাছে। (${thana}, ${area}, ${landmark2} এর কাছে।)`,
    studentCount: Math.random() < 0.85 ? 1 : 2,
    studentGender,
    preferredTeacherGender,
    salaryMin,
    salaryMax,
    negotiable,
    daysPerWeek,
    preferredTime: `${String(hour).padStart(2, '0')}:${minute}`,
    urgent: Math.random() < 0.1,
    remoteAvailable: Math.random() < 0.15,
    status: Math.random() < 0.92 ? 'Active' : 'Closed',
    postedAt,
  };
}

async function seed() {
  await mongoose.connect(MONGO_URI);
  if (!process.argv.includes('--force') && (await TuitionRequest.estimatedDocumentCount()) > 0) {
    console.log('⚠️  Tuition jobs already exist - skipped so nothing is lost. (Force: npm run seed:reset)');
    await mongoose.disconnect();
    process.exit(0);
  }
  console.log('Connected. Clearing old tuition jobs...');
  await TuitionRequest.deleteMany({});

  const jobs = [];
  let jobId = 1000 + TOTAL_JOBS; // counts down like the reference site (#1488, #1486, ...)
  for (const { category, count } of CATEGORY_MIX) {
    for (let i = 0; i < count; i++) {
      jobs.push(generateJob(jobId, category));
      jobId -= 1;
    }
  }

  // Shuffle so postedAt/newest ordering isn't grouped by category
  for (let i = jobs.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [jobs[i], jobs[j]] = [jobs[j], jobs[i]];
  }

  await TuitionRequest.insertMany(jobs, { ordered: false });

  const total = CATEGORY_MIX.reduce((s, c) => s + c.count, 0);
  console.log(`Seeded ${total} tuition requests across ${CATEGORY_MIX.length} categories.`);
  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error('Tuition-job seed failed:', err);
  process.exit(1);
});
