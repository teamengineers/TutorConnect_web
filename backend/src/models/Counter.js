const mongoose = require('mongoose');

// One document per sequence, e.g. { _id: 'payment', seq: 123 }.
// Used by utils/nextCode.js to hand out human-readable codes (TXN-90121, RP-311).
const counterSchema = new mongoose.Schema({
  _id: { type: String },
  seq: { type: Number, default: 0 }
});

module.exports = mongoose.model('Counter', counterSchema);