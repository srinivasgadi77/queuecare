# Deployment and verification

[Project guide](README.md) · [Review before changing setup](AGENTS.md) · [Security](SECURITY.md)

## Current release model

The [hosted app](https://queuecare-desk-sg29.waxypause4.chatgpt.site) uses ChatGPT Sites identity. The repository is a source export. Pushing to GitHub does not publish the app. Live credentials, deployment bindings and patient records are excluded. A fresh clone does not supply a trusted login gateway.

## Local checks

Use Node.js 22.13 or later, npm and Bash. From the repository root run the following against a development checkout.

```bash
npm ci
for file in *.test.mjs; do node "$file" || exit 1; done
TEST_ANDROID=1 node onboarding.test.mjs
npm run build
```

The Android flag exercises a test path. Physical-device checks are separate. The build selects a runtime through [run-framework.mjs](../scripts/run-framework.mjs). Check that the build generated `dist/server/wrangler.json` with a local D1 binding named `DB` before continuing. If missing, configure the development binding and rebuild. Do not copy live project identifiers or secrets into source.

For an **empty disposable local database only**, apply existing migrations in filename order. Stop on an error. For an existing database, identify and apply only pending files.

```bash
test -f dist/server/wrangler.json || exit 1
for migration in drizzle/[0-9]*.sql; do
  node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js \
    d1 execute DB --local --config dist/server/wrangler.json \
    --persist-to .wrangler/state --file "$migration" || exit 1
done
npm run start
```

Use [database checks](DATABASE.md) to verify the schema. The local server alone cannot establish a trusted staff identity. See [framework notes](../FRAMEWORK.md) for runtime diagnostics.

## Independent Cloudflare hosting — proposed migration

**Status** — Email one-time PIN is the planned staff login. This export still uses [ChatGPT sign-in](../app/login.js). Obtain explicit approval before replacing the existing authentication or hosting setup. The following is a migration plan, not a ready-to-run production deploy.

1. Prepare a Cloudflare account, a hostname and an isolated staging Worker. [Create a D1 database](https://developers.cloudflare.com/d1/get-started/) for each environment, bind it as `DB` and apply the reviewed SQL files in order. Verify staging before making production changes.
2. Configure [Access email PIN](https://developers.cloudflare.com/cloudflare-one/integrations/identity-providers/one-time-pin/) for authorized staff. Protect the staff desk, admin pages and both staff APIs. Keep the QR pages, ticket and lobby endpoints, service worker, manifest and required assets available without a staff login. Test each path independently.
3. Adapt the Worker to [validate Access JWTs](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/) including signature, issuer, audience and expiration. Derive identity from validated claims, reject untrusted headers and remove alternate routes around Access. Update login, logout and invitation text. Keep hospital role checks.
4. Set `STAFF_EMAIL` to the verified platform owner. Store sensitive values through [Worker secrets](https://developers.cloudflare.com/workers/configuration/secrets/). Leave WhatsApp disabled for testing. Live sending requires `WA_ENABLED=yes`, `WA_TOKEN`, `WA_PHONE_ID`, `WA_VERSION`, `WA_TEMPLATE`, `WA_LANGUAGE`, an appropriate provider template and consent.
5. Verify owner access, separate staff accounts and public QR flows on staging. Generate fresh staging QR codes for the staging origin. Recheck push permissions after an origin change. Decide explicitly how existing visits and data will be handled before cutover.

## Release and rollback

- Record the source commit, deployment version, hostname, migration state and previous known-good version. Back up the database securely and test recovery before changing storage.
- Use a test hospital for the [walkthrough](README.md#first-hospital-walkthrough). Verify two simultaneous desks, a delayed visit, a break, recall, bilingual audio, push, TV privacy and feedback permissions. Run the [negative tests](SECURITY.md#independent-deployment-checks).
- Publish through the chosen hosting platform only after checks pass. Verify the intended hostname, staff access and public ticket behavior. Record observed results separately from planned work.
- On failure pause rollout. Restore a compatible prior Worker release, verify the schema and reconcile active visits. Avoid overwriting newer registrations with an old backup. If a rollback would change current data or setup, obtain approval first.
