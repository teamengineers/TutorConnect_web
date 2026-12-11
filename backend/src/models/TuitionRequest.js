const mongoose = require('mongoose');
const { Schema } = mongoose;

const CATEGORIES = [
  'Bangla Version',
  'English Version',
  'English Medium (Cambridge Curriculum)',
  'English Medium (Edexcel Curriculum)',
  'Madrasa Curriculum',
  'Religious Studies',
  'Arts',
  'IELTS Preparation',
  'Professional Growth & skill Development',
];

const TuitionRequestSchema = new Schema(
  {
    jobId: { type: Number, required: true, unique: true, index: true }, // shown as "Tuition Request #<jobId>"
    category: { type: String, enum: CATEGORIES, required: true, index: true }, // a.k.a. "Medium"
    classLevel: { type: String, required: true }, // "Class 9", "SSC", "HSC", "O-Level", etc.
    subjects: [{ type: String }], // empty/["All"] means "All subjects"
    tutoringType: { type: String, enum: ['Home Tutoring', 'Online'], default: 'Home Tutoring' },

    district: { type: String, required: true, index: true },
    thana: { type: String, required: true, index: true },
    area: { type: String }, // short area label, e.g. "Mirpur-1"
    landmark: { type: String }, // free-text landmark note shown under the location line

    studentCount: { type: Number, default: 1 },
    studentGender: { type: String, enum: ['male', 'female'], required: true },
    preferredTeacherGender: { type: String, enum: ['male teacher', 'female teacher', 'any teacher'], default: 'any teacher' },

    salaryMin: { type: Number, required: true },
    salaryMax: { type: Number, required: true },
    negotiable: { type: Boolean, default: false },

    daysPerWeek: { type: Number, required: true },
    preferredTime: { type: String }, // "17:00"

    urgent: { type: Boolean, default: false },
    remoteAvailable: { type: Boolean, default: false },

    status: { type: String, enum: ['Active', 'Closed'], default: 'Active', index: true },
    postedAt: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true }
);

TuitionRequestSchema.index({ category: 1, status: 1 });
TuitionRequestSchema.index({ district: 1, thana: 1 });

module.exports = mongoose.models.TuitionRequest || mongoose.model('TuitionRequest', TuitionRequestSchema);
module.exports.CATEGORIES = CATEGORIES;
