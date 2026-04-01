🟢 DAILY DEVELOPMENT FLOW
1️⃣ Start backend
npm run dev
2️⃣ Start worker (separate terminal)
npm run worker
3️⃣ (Optional) Start Redis + Mongo

If Docker:

npm run compose:up
🟡 TESTING FLOW
Run all tests
npm run test
Stable run (no conflicts)
npm run test:serial
Debug issues
npm run test:debug
Run specific test
npm run test:post
npm run test:auth
🔵 BEFORE PUSH (IMPORTANT HABIT)

Always run:

npm run test

If tests fail → do NOT push.

This is how real teams maintain quality.

🐳 DOCKER WORKFLOW
Build image
npm run docker:build
Run container
npm run docker:run
Full system (Mongo + Redis + App)
npm run compose:up

Stop:

npm run compose:down