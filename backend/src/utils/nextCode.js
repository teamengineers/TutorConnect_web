const Counter = require('../models/Counter');

/**
 * Atomic auto-increment. $inc + upsert in one operation, so two requests at the
 * same moment can never receive the same number.
 *
 *   await nextCode('payment', 'TXN', 90000)  -> 'TXN-90001', 'TXN-90002', ...
 *   await nextCode('report',  'RP',  300)    -> 'RP-301',    'RP-302',    ...
 */
module.exports = async function nextCode(key, prefix, start = 0) {
  const c = await Counter.findOneAndUpdate(
    { _id: key },
    { $inc: { seq: 1 } },
    { new: true, upsert: true }
  );
  return `${prefix}-${start + c.seq}`;
};