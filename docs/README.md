# QSaathi project guide

QSaathi is the hospital queue application in the **queuecare** repository. This directory tracks the product, daily operations, implementation and release checklist together. Start here when onboarding a hospital or taking over development.

| I need to… | Read |
| --- | --- |
| Run a clinic and understand waiting times | [Features and queue rules](FEATURES.md) |
| Understand how a staff call reaches a patient | [Architecture](ARCHITECTURE.md) |
| Run checks or prepare a separate deployment | [Deployment](DEPLOYMENT.md) |
| Inspect storage and migrations | [Database](DATABASE.md) |
| Integrate or debug a request | [API](API.md) |
| Assign staff roles or respond to an exposed link | [Security](SECURITY.md) |
| Check delivered work and remaining gaps | [Roadmap](ROADMAP.md) |
| Change the code or update these guides | [Contributor and agent guide](AGENTS.md) |

## First hospital walkthrough

Use a test hospital and fictional patients. The current hosted version uses ChatGPT sign-in for staff. The hospital link selects a hospital and each staff member needs an authorized email.

1. **Owner** — Open [/admin](https://queuecare-desk-sg29.waxypause4.chatgpt.site/admin), choose **Add hospital**, and enter the hospital name, area, supervisor contact and doctor limit. Enter the manager name and supply a manager email to grant access during setup. A phone number alone grants no access.
2. **Open Reception** — Select the hospital, then **Reception**. Bookmark the hospital-specific link ending in `/?hospital=<id>`. Check the hospital name before entering any details.
3. **Manager or reception** — Add the doctor, room, floor, average consultation time and arrival lead time. If the room and floor are already assigned, check the names and queue codes (even for identical names) and confirm sharing or cancel to correct the form. The manager can now open **Staff access** beside the hospital name, enter an individual email and a name for Reception, choose **Reception** or **Doctor**, select the assigned doctor when applicable and click **Grant access**. Use **Copy invitation** and share it privately. To remove access choose **Revoke** and confirm. The owner assigns managers under Super Admin. See [Cloudflare setup](DEPLOYMENT.md#independent-cloudflare-hosting) for email codes.
4. **Reception** — Select a doctor and add two test patients. Show each person their own visit QR. For self-registration, a manager or owner opens **Registration & TV** and enables the two shared links.
5. **Patient** — Scan the private QR. Check the hospital, name, token and room. **Voice alerts** defaults to **On**. If prompted, tap **Enable calls & hear my token** once, or play the current reminder or call. Keep the page visible for speech. Enable phone alerts separately for background notifications.
6. **Reception or doctor** — Call the first token. Check the patient page and staff delivery status. **Call again** repeats the current token. **Call next** completes the current visit and starts the next one. Use **Finish visit** to end a consultation without advancing.
7. **Feedback** — On the completed visit page submit a rating. As Manager or Owner, open the hospital desk, choose the doctor, then **History** and open the rated visit.

## Super Admin contacts

Open [Super Admin](https://queuecare-desk-sg29.waxypause4.chatgpt.site/admin) and select **Contacts** beside **Hospitals**. Search by name or mobile and use the hospital, doctor and visit date filters. Choose **Patients**, **Returning** or **Doctors**. Expand **Visit history** to inspect retained visits. Select a masked number for a logged, temporary lookup. Use **Refresh contacts** after desk changes.

See [directory rules](FEATURES.md#contacts) for how the app estimates patient counts.

## Daily tokens

Each doctor starts a fresh sequence at midnight IST. No staff action is needed. A token can appear in History on several days, so check the date beside it. Never clear history to restart numbering. See [daily numbering](FEATURES.md#daily-token-numbering).

## Common problems

| Symptom | First check |
| --- | --- |
| Only the super admin screen is visible | Open the hospital details and choose **Reception**. An assigned Doctor account only sees its own console. |
| Cloudflare sign-in repeats | Open the clean hospital or admin URL. If the session expired, use **Sign out and restart sign-in**. For verification errors share only the displayed reference with the administrator. |
| No voice | Check the staff receipt. Follow the [voice checklist](FEATURES.md#voice-and-phone-alerts). |
| Queue changed during an action | Refresh and verify the current token before retrying. A colleague may already have advanced it. |
| QR link closed | Ask reception to check that the visit is active and issue a QR again if expired. |
| Code is on GitHub but the site looks unchanged | Publishing the hosted site is a separate release step. See [deployment](DEPLOYMENT.md). |

## Keeping the guide current

This guide builds on [application snapshot 907ffac](https://github.com/srinivasgadi77/queuecare/commit/907ffac6d2162244b87ecd33cbb20f3e8bfa0676). Track changes in the relevant chapter in the same pull request as the code. Update [ROADMAP.md](ROADMAP.md) when work ships or needs verification. Use Git history for the exact revision and record the hosted release separately. Keep patient details, private QR links and credentials out of documentation.

See [automatic staff email setup](DEPLOYMENT.md#optional-automatic-staff-email-sync) for Cloudflare staging.
