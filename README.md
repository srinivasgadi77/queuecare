# QSaathi

**[Complete project guide](docs/README.md)** · [Delivery tracker](docs/ROADMAP.md) · [Required review before changes](AGENTS.md)

Source snapshot from release 68b8e3f. The live project ID, account credentials, runtime bindings and patient data are excluded. This export is independent of the live deployment.

Each doctor’s token sequence restarts daily at midnight IST, skipping active numbers. See [daily token rules](docs/FEATURES.md#daily-token-numbering).

## Application map

- app/page.jsx and app/doctor.jsx — reception, QR tickets and doctor console
- app/admin/ — hospital and staff administration, owner-only [Contacts](docs/FEATURES.md#contacts)
- app/visit/ — patient tracking, English and Telugu voice alerts, notifications and feedback
- app/join/ and app/lobby/ — hospital QR registration and token-only queue data
- app/tv/ — waiting room display and announcements
- app/notifications.js and public/alerts.js — push delivery and background notifications
- app/model.js and app/registry.js — queue logic and permissions
- app/api/ and app/track/ — staff and patient routes
- db/ and drizzle/ — schema and migrations

Use **Call again** on the active token in Reception or Doctor to repeat a call without changing the queue. Voice plays on the patient page. Voice alerts start on. Keep the page visible and tap the token card once if the browser requires interaction. Locked devices can receive opt-in push alerts.

## Automated checks

Use Node.js 22.13 or later, npm and a shell such as Bash.

```bash
npm ci
for file in *.test.mjs; do node "$file" || exit 1; done
TEST_ANDROID=1 node onboarding.test.mjs
```

## Hosting

This project uses React, Vinext, Cloudflare Workers and a D1 binding named DB. The original site uses ChatGPT Sites authentication and environment configuration. The independent build uses Cloudflare Access email codes. Follow the [staging setup](docs/DEPLOYMENT.md#independent-cloudflare-hosting) to configure Access, D1, migrations and the owner. Managers can delegate Reception and Doctor permissions on their own hospital desk. Do not trust client-provided identity headers. See FRAMEWORK.md for the original starter notes. Git pushes to an external repository do not update the live site.
