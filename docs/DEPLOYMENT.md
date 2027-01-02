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

## Independent Cloudflare hosting

The managed site stays on ChatGPT login. The independent build accepts Cloudflare Access email codes through a self-hosted Access application. The steps below prepare a separate staging environment with fictional data. They do not migrate existing accounts, records or QR codes.

### Free private Worker for synthetic tests

Use this alternative only for the Git-connected queuecare Worker. The public custom-domain instructions below are a separate deployment.

1. Create an empty D1 database named qsaathi-staging. Apply the five reviewed migrations once in order. Never copy real patients into this environment.
2. In Worker Security enable Access for all traffic on this Worker only. Allow the named tester email and require One-time PIN. Keep the entire test site private, including QR pages, until public path handling has been separately authorized and verified.
3. Under Worker Settings → Builds set the build variable `D1_ID` to the D1 UUID. Leave `STAFF_HOST` unset. Use `npm run build` and `npx wrangler deploy`. The GitHub export has no Sites project ID. Its [build config](../vite.config.ts) selects the queuecare Worker and qsaathi-staging database in this mode. It enables only the main workers.dev route, disables preview URLs and preserves dashboard runtime variables. The local placeholder ID cannot be used for deployment.
4. Under runtime variables configure `ACCESS_TEAM` with the team slug, `ACCESS_AUD` with the Access application audience and `STAFF_EMAIL` with the designated owner email. Never commit account-specific values. Staff APIs deny requests without this configuration or a valid signed identity.
5. Confirm the build logs show DB bound to qsaathi-staging. Check that the address opens the Access gate, then verify the owner's OTP and dashboard in a separate session. A successful build alone cannot verify email delivery.

### 1. Set up authentication before publishing

1. Create a Cloudflare account and add an active zone. Reserve an unused staging hostname such as `staging.example.com`. Use a fresh staging Worker and database. Keep production separate.
2. In Zero Trust → Integrations → Identity providers add [One-time PIN](https://developers.cloudflare.com/cloudflare-one/integrations/identity-providers/one-time-pin/). Create a self-hosted Access application covering the entire staging hostname. Select One-time PIN as its login method and RS256 for application tokens. Set a session duration, for example 12 hours.
3. Use an Allow policy with individual approved email addresses including the owner, or approved hospital domains for managed mailboxes. Require One-time PIN. Never allow a whole public email provider such as gmail.com. For manual setup, add each new address to the Access policy and hospital. For automated setup, use the dedicated group below. Cloudflare verifies email ownership. QSaathi checks hospital membership and permissions on every request. Removing a QSaathi role denies the next request. Remove unused manual entries from Access as well.
4. On that same hostname, configure more specific [public path exceptions](https://developers.cloudflare.com/cloudflare-one/access-controls/policies/app-paths/) using Bypass for everyone only for patient and public resources. Include `/visit`, `/join`, `/tv`, `/track`, `/lobby`, `/alerts.js`, `/visit.webmanifest`, `/visit-chime.mp3`, `/favicon.svg` and `/_next/static/*`. Test trailing slashes and assets. Keep `/`, `/admin`, `/api` and `/admin/api` protected under the single staff application. Never bypass the entire hostname. Do not enable alternate workers.dev or preview routes.
5. Copy the team slug from `https://TEAM.cloudflareaccess.com` and [application AUD](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/). The Worker verifies the signed assertion, issuer, audience, expiry, optional not-before time, token type, subject and email. Missing configuration denies staff requests. No OTP or password is stored by QSaathi.

### 2. Build and check staging

Use Node.js 22.13+ and Bash from a clean GitHub checkout. Run the local tests above. Run the following once for a new staging database. Copy its UUID from the output.

```bash
npx wrangler login
npx wrangler whoami
npx wrangler d1 create qsaathi-staging
```

Replace the four values below. Run this block again after each rebuild. The [configuration helper](../scripts/access-config.mjs) writes only to ignored build output.

```bash
export ACCESS_TEAM='your-team-slug'
export ACCESS_AUD='your-64-character-application-audience'
export D1_ID='your-staging-database-uuid'
export STAFF_HOST='staging.example.com'
QSAATHI_ACCESS=1 npm run build
node scripts/access-config.mjs
config=dist/server/access.json
npx wrangler deploy --config "$config" --dry-run
```

### 3. Initialize and publish staging

Check the account, hostname, empty staging database and Access policies first. Apply all files only to a fresh staging database. For subsequent deployments review and apply only pending migrations. Use the same shell as above.

```bash
for file in drizzle/*.sql; do
  npx wrangler d1 execute DB --config "$config" --remote --file "$file" || exit 1
done
npx wrangler deploy --config "$config"
npx wrangler secret put STAFF_EMAIL --config "$config"
```

Enter the platform owner's email at the secret prompt. Do not include credentials in Git. Staff requests are denied until the owner is configured. Leave WhatsApp disabled on staging. Live messaging requires WA_ENABLED=yes, WA_TOKEN, WA_PHONE_ID, WA_VERSION, WA_TEMPLATE, WA_LANGUAGE, an appropriate template and consent.

### 4. Verify sign-in

Open `/admin` in a private window. Request a code using the owner email, sign in and create a fictional hospital with a manager. Share the copied invitation privately. In a separate browser the manager opens the hospital link, requests a code and uses **Staff access** to add a receptionist and an assigned doctor. Granting a role does not email a code. Verify an unassigned identity cannot open the desk, and that manager access cannot change other managers or hospitals. Confirm revocation with an active session. Test sign-out, expired sessions, private QR links, registration, TV and alerts on fresh devices. Recheck permissions after changing origins. Delay production cutover until all checks pass.

## Release and rollback

- Record the source commit, deployment version, hostname, migration state and previous known-good version. Back up the database securely and test recovery before changing storage.
- Use a test hospital for the [walkthrough](README.md#first-hospital-walkthrough). Verify two simultaneous desks, a delayed visit, a break, recall, bilingual audio, push, TV privacy and feedback permissions. Run the [negative tests](SECURITY.md#independent-deployment-checks).
- Publish through the chosen hosting platform only after checks pass. Verify the intended hostname, staff access and public ticket behavior. Record observed results separately from planned work.
- On failure pause rollout. Restore a compatible prior Worker release, verify the schema and reconcile active visits. Avoid overwriting newer registrations with an old backup. If a rollback would change current data or setup, obtain approval first.

## Optional automatic staff email sync

1. Keep the direct owner email and required One-time PIN on the staging Allow policy. Create a non-default Access rule group named **QSaathi Staff**. Include the exact owner email to keep the group nonempty. Use only individual email rules. Leave Require and Exclude empty in the group.
2. Add this group as another Include (OR) on the same policy. Use it only for this application. The Worker replaces all email rules in this group.
3. Create a token restricted to this account with Access Organizations, Identity Providers and Groups Edit. This permission extends beyond this group. Store it only as the Worker runtime secret `CF_STAFF_TOKEN`. Set runtime variables `CF_ACCOUNT_ID` and `CF_STAFF_GROUP_ID` to the account and group IDs. Never paste the token into Git, client code or logs.
4. Open Super Admin → Staff access → Sync now. Confirm the email list synced, then check policy attachment separately. In a private window request a code using an active manager email and test the hospital link. Verify revocation on the next hospital request. Check the Worker cron runs every five minutes on staging. For other standalone builds configure this schedule separately.
5. To roll back, restore any necessary manual addresses, detach the group from the policy, revoke the token and remove the three Worker bindings. Preserve the owner and PIN rules.
