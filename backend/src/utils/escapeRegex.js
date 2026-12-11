/** Escapes RegExp special characters so user-supplied search text is treated as a literal string. */
module.exports = (str = '') => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
