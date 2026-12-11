const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  name:     { type: String, required: [true, 'Name is required'], trim: true, minlength: 2,
              match: [/^[^<>]*$/, 'Name cannot contain < or >'] },
  email:    { type: String, required: true, unique: true, lowercase: true, trim: true,
              match: [/^\S+@\S+\.\S+$/, 'Enter a valid email address'] },
  phone:    { type: String, trim: true },
  password: { type: String, required: true, minlength: 6, select: false },
  role:     { type: String, enum: ['student', 'tutor', 'admin'], default: 'student' },
  gender:   { type: String, enum: ['m', 'f', 'other'], default: 'm' },
  avatar:   { type: String, default: '' },

  // student only
  grade:    { type: Number, min: 1, max: 12 },
  subjects: [{ type: String }],
  location: { type: String, trim: true, match: [/^[^<>]*$/, 'Location cannot contain < or >'] },

  favorites: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Tutor' }],
  isBlocked: { type: Boolean, default: false },
  lastLogin: Date
}, { timestamps: true });

userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 10);
  next();
});

userSchema.methods.matchPassword = function (plain) {
  return bcrypt.compare(plain, this.password);
};

module.exports = mongoose.model('User', userSchema);
