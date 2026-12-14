# Rock Interviews

This version runs the UI and API in the same Next.js deployment. PostgreSQL stores the accounts, sessions, PDF résumés, weekly availability, interview requests, payment review, feedback, reviews and notifications. The old Spring Boot code under `backend/`, its Render configuration and the original contract notes are historical. Do not run those demo endpoints against production data or reuse their credentials.

## Running the site

Use Node 22.12 or newer and PostgreSQL. Install dependencies with `npm ci` and set the following server variables in a private `.env.local` file or the deployment dashboard.

- `DATABASE_URL` is a PostgreSQL connection string. Use a dedicated empty database with TLS in production. The first API request creates the rock_ tables within a transaction.
- `ROCK_SETUP_HASH` is the lowercase SHA-256 hex digest of a randomly generated one-time secret of at least 32 random bytes. Keep the secret outside the repo. Open `/?role=admin&setup=1` and enter that private code, an email and a new password. Only one administrator can be created. Remove the environment variable after setup and redeploy. Never share the setup code or a database connection string.

Start with `npm run dev` on port 4028 or `npm run build` and `npm start`. Check `/api/v1/health` for database readiness. Preview deployments need their own isolated database for sign-in. A deployment without database access fails closed.

## User flows

1. An interviewer registers with a résumé, professional information, topics and weekly slots in India time. The administrator reviews the application in Applications and approves or declines it.
2. Students register, choose an approved interviewer and request an open time. The server prices the session and prevents duplicate reservations. The assigned interviewer can download the résumé and accept with a Meet, Teams or Zoom link.
3. Free bookings become scheduled on acceptance. In direct UPI mode the student pays the configured recipient separately. The student submits a 12-digit reference and the admin compares it with a real bank credit. The meeting link appears after approval. Rejected references can be corrected before the scheduled time. No automatic bank lookup, refunds, payouts or tax calculation are included.
4. After the session the interviewer submits feedback. The student can download the report and leave a review. Notifications are in-app. Users can change passwords under Account.
5. Bookings default to free. Leave live payment collection off on non-commercial hosting. Before accepting payments, arrange commercial hosting, publish the business terms, refund process and privacy notice, and verify the payment address and bank workflow.

## Account recovery

Save the private recovery code displayed after registration or a successful reset in a password manager. The server stores a digest and never displays the existing code again. A user with a valid session and current password can replace the code in **Account → Account recovery**. To reset, select the matching account role and use **Forgot password?** with the account email, saved code and new password. A successful reset signs out all sessions and issues a replacement code. Recovery uses no email or third-party sender. Lost passwords cannot be reset without the saved code. The initial admin setup secret cannot be used for password recovery.

## Verification

Run `npm run type-check`, `npm run lint`, `npm run build` and `npm audit --omit=dev`. To exercise `node --env-file=.env.local tests/flows.mjs`, point the app and test at an empty disposable PostgreSQL database on 127.0.0.1 port 55471, set TEST_LOCAL_TOKEN to the local setup secret, and run the server on 127.0.0.1 port 4028. The test inserts synthetic accounts and modifies test interview dates. Never point the test rig at production.

See [the launch review](docs/launch-review.md) for the prior issues and remaining operational considerations.
