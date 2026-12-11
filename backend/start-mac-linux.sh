#!/bin/bash
cd "$(dirname "$0")"
command -v node >/dev/null || { echo "Install Node.js from https://nodejs.org first"; exit 1; }
[ -d node_modules ] || npm install || exit 1
if [ ! -f .seeded ]; then
  echo "Adding demo data to MongoDB (1012 tutors, admin, students, jobs)..."
  npm run seed:all || { echo "Seeding failed: check the password in .env and Atlas > Network Access (allow your IP)"; exit 1; }
  touch .seeded
fi
echo "Starting TutorConnect at http://localhost:5000"
(sleep 5; (command -v open >/dev/null && open http://localhost:5000) || (command -v xdg-open >/dev/null && xdg-open http://localhost:5000)) &
npm start
