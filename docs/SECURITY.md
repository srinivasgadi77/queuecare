# Access and privacy

[Project guide](README.md) · [Deployment](DEPLOYMENT.md)

## Staff identity

The hosted gateway supplies authenticated user ID and email. [Owner checks](../app/access.js) compare the verified email with `STAFF_EMAIL`. [Hospital access](../app/registry.js) checks the enabled hospital and registered email. Staff use the matching ChatGPT account on the managed site or a verified Cloudflare Access email on an independent deployment. A supervisor phone number is contact information only.

| Role | Allowed scope | Limits |
| --- | --- | --- |
| Owner | Hospital directory, staff grants, plans, settings and hospital desks | Demo removal applies only to demo data. |
| Manager | Hospital queues, doctor management, history, feedback and shared links | Can grant or revoke Reception and Doctor roles only in their own enabled, non-demo hospital. Manager roles and platform directory remain owner-only. |
| Reception | Register patients, issue tickets, manage queues, call patients and add doctors | Cannot edit or archive doctors, read feedback or toggle shared links. Can display enabled links. |
| Doctor | Assigned doctor’s queue, calls, holds, breaks and timing | Restricted patient details, no other doctor’s queue or feedback. |

To change a staff role, revoke the prior membership and grant the new one. Revoke an assigned doctor’s access and close all their active visits before archiving. Close all active and held visits before disabling a hospital. Verify access after changes using the affected role.

## Link handling

- A private visit QR grants access to that visit and permitted actions. Show it only to the intended patient. Never paste it into logs, issues or screenshots. Reopening a valid QR can reuse the existing key.
- Shared registration and TV links have different purposes. For an exposed shared link, disable both through **Registration & TV**, enable them again and replace the poster and TV bookmark. Check the old links fail.
- For a leaked private link, notify the hospital manager, check the visit state and follow local incident procedures. The current UI has no dedicated immediate rotation control for a still-valid private ticket.
- Restrict database and backup access. Desk records contain personal information and row 2 contains signing keys. Push endpoints, full URLs and subscription objects are sensitive too.

## Independent deployment checks

The current gateway headers are trusted only inside the hosted environment. The [independent adapter](../app/identity.js) verifies RS256 Access application assertions with the configured team keys and audience. Use the [staging guide](DEPLOYMENT.md#independent-cloudflare-hosting). Derive identity from a validated assertion, reject missing or invalid assertions, and strip caller-supplied identity headers. Protect alternate origins as well as the primary hostname. See [Cloudflare’s JWT validation guidance](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/).

Before a hospital pilot, test with synthetic data.

- Anonymous staff and admin requests fail. A hospital A account cannot read or change hospital B.
- A Reception account cannot edit doctors or retrieve feedback. A Doctor cannot select another doctor by changing a request.
- Expired tickets and mismatched call IDs fail. A TV response contains no patient names, contact details or private visit keys.
- Confirm retention, consent, backup recovery, access reviews and incident contacts with the hospital. This guide does not certify compliance.

## Owner directory

The owner approved consolidated access for hospital operations. The server checks the owner on every listing and every mobile reveal. Staff roles have no cross-hospital directory access. The directory returns masked numbers, excludes private ticket keys, feedback, and subscriptions, and records each successful reveal in the existing owner event log with time, hospital, contact type and doctor code. The log holds the last 250 events and omits names and numbers from lookup descriptions.

Normal desk permissions still apply. Managers and the owner can maintain doctor mobiles in their hospital settings. The desk excludes stored doctor mobiles from Reception and Doctor responses. Public board, TV and ticket responses do not include them.

## Reused tokens

Printed tokens can repeat every day. They do not establish patient identity or grant access. Internal visit IDs are also not credentials. For support, verify the correct hospital, doctor, date and visit before viewing a phone number or reissuing a QR link. Public links retain their existing authorization and expiry rules.

On independent builds the assertion header takes precedence. When absent, a CF_Authorization application cookie must pass the same signature, issuer, audience, identity and time checks. An invalid assertion never falls back to another credential. Verification failures return a short reason without tokens or user details.

Workers must use manual redirect handling for the fixed team certificate URL. Reject redirects and all other non-success statuses before parsing keys. The fetch redirect mode called error is unsupported by this runtime.

## Access group boundaries

Only the standalone Worker sends the configured owner address and enabled hospital staff emails to the dedicated Access group. The token has broader account privileges than this operation requires. Restrict it to the staging account and rotate it if exposed. Preserve the separate owner rule and required PIN. A group update does not invalidate browser sessions. Every hospital request still checks current membership. Never share the managed group with other applications.

## Staff display names

Names have no effect on authorization. Only the owner can rename an existing manager or receptionist. A manager can set a name when granting Reception access at their hospital. Public and patient responses exclude staff profiles.
