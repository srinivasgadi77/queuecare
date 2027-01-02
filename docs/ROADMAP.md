# Delivery tracker

[Project guide](README.md) · [Change approval rules](AGENTS.md)

Baseline source [907ffac](https://github.com/srinivasgadi77/queuecare/commit/907ffac6d2162244b87ecd33cbb20f3e8bfa0676) corresponds to hosted version 32. The statuses describe this baseline. A proposal here does not authorize a change.

## Release notes

- 2027-01-02 · Owner requested that confirmation replace the duplicate registration block for same-name doctors sharing a room. Added server confirmation checks, queue codes and regression tests for creation and editing.
- 2027-01-02 · Added room sharing confirmation to doctor creation and location changes. Cancel preserves the form. Existing permissions and duplicate registration checks remain in place.

- 2027-01-02 · Android foreground call playback now uses an unlocked audio context first and tries to resume interrupted sound. Added a preparation button while waiting and simulated next, call and recall checks. Real-device confirmation remains open.

- 2027-01-02 · Added hospital-specific Manager and Reception profiles, grant-time name entry and owner name corrections for existing logins.

- 2027-01-02 · Reproduced the key retrieval error in workerd. Switched the fixed Access certificate request to manual redirect handling and retained the non-2xx rejection. Tested signed headers and cookies in workerd, rejected a redirect in the regression test and passed all eleven suites, Android simulation, build and dry run.

- 2027-01-02 · Fixed independent staff and owner sign-in links that pointed to the current page. Added verification diagnostics and tests for signed application cookies. Reviewed access guides and retained the existing role and token checks. All eleven suites, simulated Android, build and deployment dry run passed. Live verification pending.

- 2027-01-01 · Owner approved private workers.dev staging with synthetic data. Added a Git-connected staging build path to replace the local D1 placeholder when D1_ID is configured. All eleven suites, Android simulation, production build and Wrangler dry run passed. Check [deployment](DEPLOYMENT.md#free-private-worker-for-synthetic-tests) for live validation steps. Managed site unchanged.

- 2027-01-01 · Hosted version 38 · Source 68b8e3f · Owner approved Manager grants and revocations for local Reception and Doctor accounts and preparation of independent [Access email codes](DEPLOYMENT.md#independent-cloudflare-hosting). Manager changes deployed on the managed site with existing ChatGPT identity. Eleven suites, Android simulation, both builds and a staging Wrangler dry run passed. Signed synthetic API tests passed. Cloudflare provisioning, actual email delivery and device checks remain open.

- 2027-01-01 · Version 37 · Source fcef285 · Added the current IST date to the patient header. Verified the year boundary and a device in another time zone.

- 2027-01-01 · Hosted version 36 · Source 756208c · Automatic audio preparation and a visible On/Off switch for patient calls. Tested automatic playback, blocked-event recovery, repeat calls and deliberate mute in a simulated patient screen. All ten suites, Android simulation and production build passed. Physical iPhone verification remains open.

- 2027-01-01 · Hosted version 35 · Source 4b47611 · Owner approved daily per-doctor numbering in IST, preserving active tokens, links and history. Added independent visit IDs and dated History rows. Verified by [daily tests](../daily.test.mjs), in-memory API regression tests, a simulated reception screen, the Android test path and production build. No live patient records were used for testing.

- 2027-01-01 · Hosted version 34 · Source d63c942 · Owner approved the cross-hospital Contacts screen for administration. Added doctor mobiles, masked lookups, audit events and grouped visit history. Fixed duplicate doctor edits, stale desk reads and invalid patient actions. All nine suites, Android simulation, component checks and build passed. Live owner records were not used for testing.

- 2027-01-01 · Hosted version 33 · Source 5ac1142 · Owner requested the QSaathi product name across staff and patient screens, invitations, notifications and installation labels. Existing host, repository URL and QR links retained. All eight suites, Android test path and build passed. Device verification remains open.

## Implemented in source

| Area | Coverage | Evidence |
| --- | --- | --- |
| Hospital and staff setup | Limits, roles, doctor assignment and directory controls | [Admin tests](../admin.test.mjs) |
| Queue management | Registration, timing, breaks, holds, cancellation and completion | [Queue tests](../phase1.test.mjs) |
| Patient experience | QR visits, self-registration, feedback and token board | [Onboarding tests](../onboarding.test.mjs) |
| Calls | Repeat call, receipt status, Telugu then English and manual replay | [Voice tests](../voice.test.mjs) |
| Phone alerts | Opt-in Web Push and refresh on resume | [Background](../background.test.mjs) and [resume](../resume.test.mjs) tests |

## Open work

| Priority | Status | Completion evidence |
| --- | --- | --- |
| 1. Patient call reliability | Physical verification pending | On iPhone and Android, confirm audible Telugu then English on first call and recall. Check blocked, muted and stop behavior. Record push results separately with screen locked. |
| 2. Independent staff sign-in | Implemented for independent builds, staging pending | Approval recorded, Access email PIN working in staging, unauthorized users denied and public QR flows preserved. |
| 3. Hospital pilot readiness | Review pending | Hospital confirms data retention, consent, staff offboarding, restore rehearsal and missed-call procedure. |
| 4. WhatsApp | Optional integration, live delivery unverified | Provider configured, test recipient consent recorded and delivery confirmed independently. |

## Updating this tracker

For each material change record the date, scope, review decision, test evidence, commit or PR, hosted version and any unverified behavior. Link the matching guide chapter. Use a separate status for implemented, deployed and verified on a device. Avoid patient data in evidence.

## Staff email provisioning

Implemented optional staging Access group sync and owner retry. Verify live OTP delivery with the mailbox holder after setup. Keep manual policy management for deployments without the integration.
