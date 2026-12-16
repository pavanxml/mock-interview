# Rock Interviews launch review

14 December 2026 • Baseline 0d58e18

| Priority | Area | What failed in the original release | Change |
| --- | --- | --- | --- |
| Blocker | Availability | Vercel served the form, but Render reported a failed service. Its PostgreSQL connection failed on hostname resolution. The configured health endpoint timed out after 95 seconds. | Next.js now serves the API with a new PostgreSQL database. The old database is untouched. |
| Blocker | Authentication | Student sign-in could fall through to a demo account and registration could report success on network errors. The admin page relied on client credentials. | Server validation, salted password hashes, unique role and email pairs, one-time admin enrollment, rate limits, expiring HTTP-only sessions and explicit errors. |
| Blocker | Data isolation | Demo routes returned sample profiles and dashboard reads relied on browser-supplied identity. | Routes check server sessions, role and ownership. Users no longer choose whose data to fetch. |
| Blocker | Checkout | The app asked for card details and could show payment success with no processor confirmation. | Removed card fields. Free mode is the default. Optional direct UPI transfers require matching a bank credit before approval. |
| High | Storage | Controllers used temporary JSON files. Résumé upload sent only a filename. | Persistent PostgreSQL records and private PDF downloads with a 2 MB cap. |
| High | Scheduling | Fake availability and fixed counts did not reflect approved interviewers. | Weekly availability, actual bookings and unique slot constraints. Dates and times use IST. |
| High | Workflow | Local actions could look saved when they were lost on refresh. Sample data could appear on failure. | Persistent notifications, account changes, interviewer decisions, payment review, feedback and reviews. |
| Medium | Usability | Duplicate sign-up links, interviewer sign-in hidden behind registration, clipped fields on phones and excess whitespace. | Unified login, full-width workspaces, compact booking cards, role navigation, mobile menu, light and dark themes and IBM Plex Sans. |
| Medium | Build | TypeScript and lint failures were ignored. | Build checks are enabled. Dependencies are locked. |

## December update

- Sign-in, registration and all three workspaces share a navy and cyan theme with IBM Plex Sans. Booking status filters, search and profile search use only records available to the signed-in role.
- Recovery uses a private one-time code issued during registration or reset. Users who know their current password can replace the code in Account. Booking notifications can use a dedicated Apps Script sender. See the README for configuration and delivery tests.
- Browser checks covered login at 320, 375 and 1366 pixels wide, mobile navigation, search, status filtering and all three roles with local test accounts.

## Before commercial rollout

- Complete the one-time admin setup and approve real interviewers. Until then, the booking screen intentionally has no available interviewers.
- No paid services were ordered. Check hosting terms, database limits, backup and restore procedures, and availability monitoring before wider use.
- Email ownership verification, email-based password recovery, malware scanning for uploads and automated payment reconciliation are not configured. Treat PDFs as untrusted downloads.
- The application provides direct meeting links, in-app notifications and a manual payment review queue. It does not host calls or automatically transfer money to interviewers. The old demo withdrawal, complaint, and sample analytics screens are excluded.
- Live bank transfers, refunds, high-volume load testing and physical mobile UPI app handoff require separate operational checks. UI checks use browser phone-sized viewports.
