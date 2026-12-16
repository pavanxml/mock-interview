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

## Booking notifications

The app always saves in-app alerts. Booking email is optional and runs after the database commit. The server looks up the recipient from the booking and sends a separate message to each person. Demo accounts and reserved example domains are excluded. Messages show the topic, time in India and duration. Users sign in to see their private details. Saved-code password recovery is unchanged.

1. In a private Apps Script project owned by the dedicated sender, install [Code.gs](integrations/rock-mail/Code.gs). Run `setup` once to authorize MailApp and create the signing key in Script Properties. The script does not need inbox access.
2. Deploy the script as a web app executing as the owner. Allow access by anyone so Vercel can POST. Only a valid signed payload less than five minutes old can send mail. Never share the script project or the signing key.
3. In Vercel Production only, set `ROCK_MAIL_WEBAPP` to the Google script deployment URL ending in `/exec` and `ROCK_MAIL_SECRET` to the matching private script property. Mark the key sensitive. Redeploy after changing environment variables. Removing either setting disables delivery.
4. To check delivery, optionally set `ROCK_MAIL_TEST_TO` to an authorized real inbox in Production. An authenticated admin can POST an empty JSON object to `/api/v1/mail-test` once per ten minutes. The server ignores client-supplied recipients. This sends a sample without creating a booking. Confirm receipt in the destination mailbox.

Delivery is best effort. The server retries a transient failure once using the same delivery ID. The script remembers accepted IDs for replay protection. Check application logs for delivery failures and the Apps Script execution dashboard for quota issues. Successful submission does not establish inbox placement. No historical bookings are emailed. Run `node tests/mail.mjs` for the offline sender and template checks.

## Verification

Run `npm run type-check`, `npm run lint`, `npm run build` and `npm audit --omit=dev`. To exercise `node --env-file=.env.local tests/flows.mjs`, point the app and test at an empty disposable PostgreSQL database on 127.0.0.1 port 55471, set TEST_LOCAL_TOKEN to the local setup secret, and run the server on 127.0.0.1 port 4028. The test inserts synthetic accounts and modifies test interview dates. Never point the test rig at production.

See [the launch review](docs/launch-review.md) for the prior issues and remaining operational considerations.
