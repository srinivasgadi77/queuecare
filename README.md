# QueueCare

Independent Cloudflare Workers edition with email one-time PIN login for staff. See the [setup and hospital onboarding guide](CLOUDFLARE.md).

## Application map

- app/page.jsx and app/doctor.jsx — reception, QR tickets and doctor console
- app/admin/ — hospital and staff administration
- app/visit/ — patient status, refresh, audio and alert setup
- app/notifications.js and public/alerts.js — push delivery and background notifications
- app/model.js and app/registry.js — queue logic and permissions
- app/api/ and app/track/ — staff and patient routes
- db/ and drizzle/ — schema and migrations

## Automated checks

Use Node.js 22.13 or later, npm and a shell such as Bash.

```bash
npm ci
for file in *.test.mjs; do node "$file" || exit 1; done
TEST_ANDROID=1 node onboarding.test.mjs
```

## Hosting

This branch uses Cloudflare Access and a D1 binding named DB. The ChatGPT-hosted app is separate. See [CLOUDFLARE.md](CLOUDFLARE.md) for deployment, permissions and testing.
