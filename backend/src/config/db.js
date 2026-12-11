const mongoose = require('mongoose');
const { mongoUri } = require('./env');

mongoose.set('strictQuery', true);

mongoose.connection.on('error', (err) => console.error('❌ MongoDB error:', err.message));
mongoose.connection.on('disconnected', () => console.warn('⚠️  MongoDB disconnected'));

async function connectDB() {
  await mongoose.connect(mongoUri, {
    serverSelectionTimeoutMS: 10000, // fail fast instead of hanging if Mongo is unreachable
  });
  console.log('✅ MongoDB connected:', mongoose.connection.name);
}

/** used for a clean shutdown on SIGINT/SIGTERM so in-flight writes aren't cut off mid-way */
async function disconnectDB() {
  await mongoose.connection.close();
}

module.exports = connectDB;
module.exports.disconnectDB = disconnectDB;
