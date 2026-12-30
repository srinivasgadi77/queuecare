# QueueCare hospital access with email codes

This version runs independently on Cloudflare Workers. Cloudflare Access verifies a staff member’s email with a one-time PIN. QueueCare checks their hospital, role and assigned doctor on each staff request. The patient QR page remains public and requires a private visit token to retrieve any details.

The original ChatGPT-hosted deployment still uses ChatGPT sign-in. These are separate deployments with separate databases. Existing QR codes belong to their original host. Use fictional data through the pilot and close all active visits before a cutover.

## 1. Create the hosting account

1. Create a [Cloudflare account](https://dash.cloudflare.com/sign-up). Enable multi-factor authentication for the owner and secure the owner’s email account.
2. In Workers & Pages, choose your workers.dev subdomain. With a subdomain of example, this project’s hostname is queuecare.example.workers.dev. A custom domain is optional.
3. Open Zero Trust, choose a team name and note the team domain, such as myteam.cloudflareaccess.com. Enable **One-time PIN** in your [login methods](https://developers.cloudflare.com/cloudflare-one/integrations/identity-providers/one-time-pin/).
4. Use a current Node.js 22 or 24 release, npm and Git. Run the following in a terminal.

```sh
git clone --branch cloudflare-email-access https://github.com/srinivasgadi77/queuecare.git
cd queuecare
npm ci
npx wrangler login
npx wrangler whoami
npx wrangler d1 create queuecare
```

Record the D1 database ID. If the database already exists, use its ID after verifying the account and database name. If Wrangler offers to generate or change project configuration, decline. The build generates it.

## 2. Configure one staff application

Open [Zero Trust → Access controls → Applications](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/self-hosted-public-app/) and add a self-hosted application named QueueCare staff. Use one application with the same hostname and the following paths as separate public hostname entries so the audience stays the same.

| Path | Purpose |
| --- | --- |
| /staff | Staff sign-in and hospital dashboard |
| /api | Staff API |
| /admin | Super Admin |
| /admin/api | Administration API |

Enter the path without the leading slash when the dashboard supplies it. If a parent path already covers its subpaths, verify coverage of /admin/api. Use path-specific rules. A whole-host login requirement would block patients. Keep /visit, /track, /alerts.js, /visit.webmanifest, /visit-chime.mp3 and static assets public. Do not enable a Worker-wide login gate.

- Select One-time PIN as the login method. Create an Allow policy with **Emails** and list the owner plus individually approved staff. Avoid Everyone, Bypass and broad email domains.
- Choose a session duration appropriate for shared hospital devices, for example eight hours. Staff should sign out at shift change.
- Copy the application's AUD tag. The Worker validates issuer, signature, audience, expiry and identity before granting staff access. See [Cloudflare JWT validation](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/).
- If the dashboard needs an existing hostname first, create a blank placeholder Worker named queuecare with no data, then configure Access before deploying this application.

## 3. Configure and deploy

Copy the template and edit the private local file. Use the same owner email as the Access policy. The team domain excludes https:// and any path. Never commit the environment file or put tokens in Git.

```sh
cp cloudflare.example .env.queuecare
```

| Setting | Value to enter |
| --- | --- |
| STAFF_EMAIL | One platform owner email, never a shared hospital account |
| ACCESS_TEAM_DOMAIN | Your team’s cloudflareaccess.com hostname |
| ACCESS_AUD | The 64-character application AUD tag |
| D1_ID | Database UUID from step 1 |

Run these commands from the project root. The configuration step must follow every build. Check the account and bindings in the dry run before applying changes.

```sh
npm run build
node --env-file=.env.queuecare scripts/cloudflare-config.mjs
npx wrangler deploy --dry-run --config dist/server/wrangler.json
npx wrangler d1 migrations apply DB --remote --config dist/server/wrangler.json
npx wrangler deploy --config dist/server/wrangler.json
```

This creates a fresh database schema. The default Main clinic contains sample entries. Create a separate real hospital. GitHub pushes alone do not deploy this application. If the session expires, reopen the original staff link and request a new PIN.

## 4. Give a hospital access

1. Open https://YOUR-HOST/admin. Use the owner email and the PIN from Cloudflare. Only the owner can manage the staff directory.
2. Choose **Hospitals → Add hospital**. Enter the name, manager’s contact number, doctor limit and optional manager login email. The phone is for contact only. A login email grants Manager access immediately. Leave the field blank if the email is unconfirmed.
3. Add that exact email to the Cloudflare Access Allow policy. Do this for every new staff member. The policy verifies who can reach the staff app. The QueueCare grant determines which hospital and operations they can access.
4. Use **Copy manager invitation** and share it directly with the manager. The hospital link looks like https://YOUR-HOST/staff?hospital=3. Always copy the actual link. No email is sent when creating a hospital.
5. The manager opens the link, enters the invited email, requests a code and signs in. They can add doctors with room, floor and timing.
6. For each receptionist or doctor, open **Staff access → Grant access**, select the hospital, enter their individual email and select a role. For a Doctor, select an existing doctor profile. Choose **Copy invitation**. Never share a PIN or an owner account.
7. For departures, revoke the QueueCare grant first. Remove the email from the Access policy if no other hospital needs it and revoke the Cloudflare session. For a role change, revoke and grant again.

| Role | Scope |
| --- | --- |
| Owner | All hospitals, accounts, roles and settings |
| Manager | Own hospital’s queue, doctor profiles and history |
| Reception | Manage the queue and add doctors. Cannot edit or remove doctors |
| Doctor | Assigned doctor’s queue and consultation controls |
| Patient | Own visit through its expiring QR link |

## 5. Verify with test accounts before admitting patients

- Use a private browser to open a staff link. Confirm the PIN challenge. Test both an approved and an unapproved address. A PIN expires in ten minutes. Check spam if no code arrives.
- Verify that a manager cannot open a second hospital by changing the hospital number, and a doctor cannot see another doctor’s queue.
- Revoke a grant and verify that the next staff API request is denied. Close shared browser windows after signing out.
- Scan a new test QR code from another device without signing in. Check the patient name, room and floor, then test both alerts. Notification permissions are specific to the new hostname.
- If sign-in succeeds but all staff calls are denied, confirm the team domain, AUD, owner email and Access coverage for the API paths. Check that the app and database belong to the same Cloudflare account.
- Before using real data, review the hospital’s privacy, retention, backup and data-location requirements. Confirm a recovery process and keep a manual fallback for outages.
