const AppError = require('./AppError');

const WALLETS = ['bKash', 'Nagad', 'Rocket'];
const METHODS = [...WALLETS, 'Card'];

const digits = v => String(v == null ? '' : v).replace(/\D/g, '');

const luhn = num => {
  let sum = 0, alt = false;
  for (let i = num.length - 1; i >= 0; i--) {
    let n = Number(num[i]);
    if (alt) { n *= 2; if (n > 9) n -= 9; }
    sum += n; alt = !alt;
  }
  return sum % 10 === 0;
};

/**
 * Validates the account details sent from the payment page and returns ONLY a
 * masked version. The full number, expiry and CVC are never stored or logged.
 *
 *   bKash/Nagad/Rocket: 01712345678 -> 017*****678
 *   Card:               4111111111111111 -> **** **** **** 1111
 */
function checkAccount(method, account = {}) {
  if (!METHODS.includes(method)) throw new AppError('Choose a valid payment method', 400);

  if (WALLETS.includes(method)) {
    const num = digits(account.number);
    if (!/^01[3-9]\d{8}$/.test(num)) throw new AppError(`Enter a valid ${method} number (11 digits, 01XXXXXXXXX)`, 400);
    return { masked: num.slice(0, 3) + '*****' + num.slice(-3) };
  }

  // Card
  const num = digits(account.number);
  if (num.length < 13 || num.length > 19 || !luhn(num)) throw new AppError('Enter a valid card number', 400);
  if (!String(account.name || '').trim()) throw new AppError('Enter the name on the card', 400);

  const m = /^(\d{2})\s*\/\s*(\d{2})$/.exec(String(account.expiry || '').trim());
  if (!m || +m[1] < 1 || +m[1] > 12) throw new AppError('Enter the card expiry as MM/YY', 400);
  const now = new Date();
  const expired = (2000 + +m[2]) < now.getFullYear() || ((2000 + +m[2]) === now.getFullYear() && +m[1] < now.getMonth() + 1);
  if (expired) throw new AppError('This card has expired', 400);

  if (!/^\d{3,4}$/.test(String(account.cvc || ''))) throw new AppError('Enter the 3 or 4 digit CVC', 400);
  return { masked: '**** **** **** ' + num.slice(-4) };
}

module.exports = { checkAccount, METHODS, WALLETS };