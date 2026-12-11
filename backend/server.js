const path = require('path');
const http = require('http');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const mongoSanitize = require('express-mongo-sanitize');
const hpp = require('hpp');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const jwt = require('jsonwebtoken');

const config = require('./src/config/env');
const connectDB = require('./src/config/db');
const { disconnectDB } = require('./src/config/db');
const routes = require('./src/routes');
const { notFound, errorHandler } = require('./src/middleware/error');
const { startSweeper: startEscrowSweeper } = require('./src/utils/escrow');

const app = express();

/* ---------- security & parsing middleware ---------- */
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' }, // allow /uploads to be fetched by the frontend
  // Tuition-jobs / categories / tutor-profile pages use the Tailwind CDN + inline scripts, so allow them.
  contentSecurityPolicy: {
    useDefaults: true,
    directives: {
      'script-src': ["'self'", "'unsafe-inline'", 'https://cdn.tailwindcss.com'],
      'script-src-attr': ["'unsafe-inline'"],
      'img-src': ["'self'", 'data:', 'https:'],
      'connect-src': ["'self'", 'ws:', 'wss:'],
      // helmet's default makes browsers upgrade http://localhost assets to https -> broken CSS/JS in dev
      'upgrade-insecure-requests': config.isProd ? [] : null
    }
  }
}));
app.use(cors({ origin: config.clientUrl, credentials: true }));
app.use(compression());
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(mongoSanitize());  // strips $/. operators from req.body/query/params -> blocks NoSQL injection
app.use(hpp());            // guards against duplicate query-param pollution (?role=admin&role=student)
if (!config.isProd) app.use(morgan('dev'));

app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// ---------- frontend ----------
// public/ ফোল্ডারের HTML, CSS, JS সরাসরি এখান থেকেই serve হয়
const PUBLIC = path.join(__dirname, '..', 'frontend');
app.use(express.static(PUBLIC, { extensions: ['html'] }));

app.use('/api/auth', rateLimit({ windowMs: 15 * 60 * 1000, max: 50, standardHeaders: true, legacyHeaders: false }));   // brute-force guard
// public guardian links: limit guessing / scraping (the tokens are 192-bit, so this is just an extra layer)
app.use('/api/guardian/view', rateLimit({ windowMs: 15 * 60 * 1000, max: 120, standardHeaders: true, legacyHeaders: false }));
app.use('/api', routes);

// API ছাড়া বাকি সব request-এ frontend-এর index.html পাঠাও
app.get(/^(?!\/api|\/uploads).*/, (req, res, next) => {
  if (path.extname(req.path)) return next();
  res.sendFile(path.join(PUBLIC, 'index.html'));
});

app.use(notFound);
app.use(errorHandler);

/* ---------- socket.io (live chat) ---------- */
const server = http.createServer(app);
const { Server } = require('socket.io');
const io = new Server(server, { cors: { origin: config.clientUrl } });
app.set('io', io);

io.use((socket, next) => {
  const token = socket.handshake.auth && socket.handshake.auth.token;
  if (!token) return next(new Error('No token'));
  try {
    socket.userId = jwt.verify(token, config.jwtSecret).id;
    next();
  } catch (e) { next(new Error('Invalid token')); }
});

io.on('connection', (socket) => {
  socket.join(String(socket.userId));                 // private room per user
  socket.on('typing', ({ to }) => io.to(String(to)).emit('typing', { from: socket.userId }));
  socket.on('disconnect', () => {});
});

/* ---------- start ---------- */
connectDB()
  .then(() => server.listen(config.port, () => {
    startEscrowSweeper();   // Session Escrow: auto-release classes nobody responded to within the window
    console.log(`\n🚀 TutorConnect চালু হয়েছে (${config.env})`);
    console.log(`   Website : http://localhost:${config.port}`);
    console.log(`   API     : http://localhost:${config.port}/api\n`);
  }))
  .catch(err => {
    console.error('\n❌ MongoDB-তে connect করা যায়নি:', err.message);
    console.error('   MongoDB চালু আছে কি না দেখো, অথবা .env-এর MONGO_URI ঠিক করো।');
    console.error('   Atlas হলে: Network Access-এ তোমার IP (বা 0.0.0.0/0) allow করা আছে কি না এবং user/password ঠিক আছে কি না দেখো।\n');
    process.exit(1);
  });

/* ---------- graceful shutdown & safety nets ---------- */
async function shutdown(signal) {
  console.log(`\n${signal} received, shutting down gracefully…`);
  server.close(async () => {
    await disconnectDB();
    console.log('✅ Server closed, MongoDB disconnected.');
    process.exit(0);
  });
  // don't hang forever waiting on stuck connections
  setTimeout(() => process.exit(1), 10000).unref();
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

process.on('unhandledRejection', (err) => {
  console.error('Unhandled rejection:', err.message);
});
process.on('uncaughtException', (err) => {
  console.error('Uncaught exception - shutting down:', err);
  process.exit(1);
});
