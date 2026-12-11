/* =========================================================
   Demo data. Replace with API calls (Express + MongoDB) later.
   e.g. fetch('/api/tutors') -> TC.tutors
   ========================================================= */
window.TC = window.TC || {};

TC.tutors = [
  { id: 1,  name: 'Nusrat Jahan',   g: 'f', subject: 'Mathematics', more: [['Physics', 'Class 6-10']], grades: [6, 12], rating: 4.9, reviews: 120, fee: 5000, location: 'Mirpur',    modes: ['Offline', 'Online'], exp: 3, edu: 'BSc in CSE, University of Dhaka',        match: 95, completed: 24, response: 95 },
  { id: 2,  name: 'Tanvir Ahmed',   g: 'm', subject: 'Physics',     more: [],                           grades: [8, 12], rating: 4.7, reviews: 98,  fee: 4500, location: 'Dhanmondi', modes: ['Online'],            exp: 4, edu: 'BSc in Physics, University of Dhaka',    match: 82, completed: 31, response: 92 },
  { id: 3,  name: 'Sadia Rahman',   g: 'f', subject: 'English',     more: [],                           grades: [5, 10], rating: 4.8, reviews: 76,  fee: 4000, location: 'Uttara',    modes: ['Online'],            exp: 3, edu: 'BA in English, Dhaka University',        match: 89, completed: 18, response: 97 },
  { id: 4,  name: 'Fahim Hasan',    g: 'm', subject: 'ICT',         more: [],                           grades: [9, 12], rating: 4.8, reviews: 110, fee: 3500, location: 'Gulshan',   modes: ['Online'],            exp: 5, edu: 'BSc in CSE, BUET',                       match: 78, completed: 42, response: 94 },
  { id: 5,  name: 'Mitu Akter',     g: 'f', subject: 'Chemistry',   more: [['Biology', 'Class 8-10']], grades: [8, 12], rating: 4.6, reviews: 54,  fee: 3800, location: 'Mirpur',    modes: ['Offline'],           exp: 2, edu: 'BSc in Chemistry, Jahangirnagar University', match: 74, completed: 12, response: 90 },
  { id: 6,  name: 'Rafiq Islam',    g: 'm', subject: 'Physics',     more: [],                           grades: [8, 12], rating: 4.5, reviews: 41,  fee: 3200, location: 'Mirpur',    modes: ['Offline', 'Online'], exp: 2, edu: 'BSc in Physics, Dhaka College',          match: 71, completed: 9,  response: 88 },
  { id: 7,  name: 'Arif Hossain',   g: 'm', subject: 'English',     more: [],                           grades: [5, 9],  rating: 4.4, reviews: 37,  fee: 3000, location: 'Uttara',    modes: ['Online'],            exp: 1, edu: 'BA in English, National University',    match: 66, completed: 7,  response: 85 },
  { id: 8,  name: 'Farhana Yesmin', g: 'f', subject: 'Biology',     more: [],                           grades: [9, 12], rating: 4.8, reviews: 63,  fee: 4200, location: 'Dhanmondi', modes: ['Offline'],           exp: 4, edu: 'MBBS, Dhaka Medical College',            match: 68, completed: 22, response: 96 },
  { id: 9,  name: 'Imran Khan',     g: 'm', subject: 'Mathematics', more: [['Physics', 'Class 9-12']], grades: [9, 12], rating: 4.6, reviews: 88,  fee: 6000, location: 'Gulshan',   modes: ['Offline', 'Online'], exp: 6, edu: 'BSc in EEE, BUET',                       match: 80, completed: 36, response: 93 },
  { id: 10, name: 'Tasnim Jahan',   g: 'f', subject: 'ICT',         more: [],                           grades: [8, 12], rating: 4.7, reviews: 52,  fee: 3600, location: 'Mirpur',    modes: ['Online'],            exp: 2, edu: 'BSc in CSE, East West University',       match: 72, completed: 14, response: 91 },
  { id: 11, name: 'Rakib Hasan',    g: 'm', subject: 'Chemistry',   more: [],                           grades: [8, 12], rating: 4.3, reviews: 29,  fee: 2800, location: 'Uttara',    modes: ['Offline'],           exp: 1, edu: 'BSc in Chemistry, Dhaka College',        match: 60, completed: 5,  response: 82 },
  { id: 12, name: 'Sumaiya Akter',  g: 'f', subject: 'English',     more: [['Bangla', 'Class 5-8']],   grades: [5, 10], rating: 4.9, reviews: 91,  fee: 5500, location: 'Dhanmondi', modes: ['Offline', 'Online'], exp: 5, edu: 'MA in English, University of Dhaka',    match: 76, completed: 33, response: 98 }
];

TC.people = { // non-tutor people used in dashboards
  'Tanvir Rahman': 'm', 'Rakib Ahmed': 'm', 'Sadia Islam': 'f', 'Admin User': 'm',
  'Anika Rahman': 'f', 'Rafiq Islam': 'm', 'Mitu Akter': 'f', 'Arif Hossain': 'm'
};

TC.reviewsSample = [
  { name: 'Rakib Ahmed', g: 'm', rating: 5.0, text: 'Very good teacher. Explained concepts clearly!', when: '2 weeks ago' },
  { name: 'Sadia Islam', g: 'f', rating: 4.5, text: 'Highly recommend!', when: '1 month ago' },
  { name: 'Anika Rahman', g: 'f', rating: 5.0, text: 'Always on time and very patient with questions.', when: '2 months ago' }
];

TC.subjects = ['Mathematics', 'Physics', 'Chemistry', 'Biology', 'English', 'Bangla', 'ICT', 'Arabic & Islamic Studies', 'Quran Recitation', 'Drawing & Painting', 'Music', 'IELTS', 'Spoken English', 'Web Development', 'Graphic Design'];
TC.locations = ['Mirpur', 'Dhanmondi', 'Uttara', 'Gulshan', 'Banani', 'Mohammadpur', 'Badda', 'Rampura', 'Motijheel', 'Bashundhara', 'Chattogram', 'Sylhet', 'Rajshahi', 'Khulna', 'Cumilla'];

/* demo mode (backend off): give the demo tutors human portrait photos too */
TC.tutors.forEach((t, i) => { if (!t.photo) t.photo = `https://randomuser.me/api/portraits/${t.g === 'f' ? 'women' : 'men'}/${(i * 7 + 3) % 50}.jpg`; });
