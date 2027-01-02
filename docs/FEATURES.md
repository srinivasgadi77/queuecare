# Features and queue rules

[Project guide](README.md) · [Role permissions](SECURITY.md)

## From registration to consultation

- Each enabled hospital has its own doctor list. When adding a doctor or moving one to a room already assigned on the same floor, the desk names the active doctors sharing it. Choose **Confirm and add** or **Confirm and update** to share the room. **Cancel** returns to the filled form without saving. Doctors with identical names can share a room. Use their queue codes to distinguish them. Changing a name to match another doctor in the same room also requires confirmation. Other edits that keep the assignment need no reconfirmation. A doctor has a room, floor, average consultation time (1–180 minutes) and arrival lead (0–120 minutes). Reception can add a doctor. Manager or Owner handles corrections and archival.
- Reception can issue a token with a name and optional mobile number. WhatsApp opt-in requires a valid number. Self-registration requires a name and a 10-digit Indian mobile starting with 6–9. It marks the patient present.
- Registration appends to the selected waiting list. A matching active name and phone for that doctor is rejected. New registrations are capped at 100 waiting per doctor. The token stays the same as the position changes.
- The patient page shows hospital, patient, doctor, token, room and floor, check-in status and an estimate when available. Times display in India Standard Time.
- **Call next** moves the first waiting patient to current and completes any previous consultation. Check presence before confirming. **Finish visit** leaves the remaining queue intact. **Call again** creates a fresh call ID for the current patient. Wait at least 10 seconds between repeat calls.

The patient header shows the date of the latest queue update in IST above the hospital name. It changes on the first update after midnight, even for a token issued yesterday.

## Daily token numbering

- Each doctor in each hospital has an independent counter. Midnight in India (00:00 IST, 18:30 UTC the previous day) starts a new calendar day. The first registration normally receives A-01, B-01 or the corresponding doctor prefix.
- Reception and self-registration share the same sequence. The desk shows a preview. The server assigns the number when it processes registration. No scheduled reset or manual clearing is required.
- Waiting, held and in-consultation patients keep their tokens, positions, private links and existing expiry times. If A-01 is still active, the counter skips it. If A-02 is also active, the first new token is A-03. A number already issued or skipped by the advancing counter is never recycled that day.
- Cancellation, completion and history clearing do not rewind the day's counter. A patient rejoining from hold retains their token. Overnight visits may still need QR renewal on the usual 24-hour schedule.
- Reception History shows the registration date beside each token and the date and time of closure in IST. Older records without a registration date use their closure date as a fallback. Select a specific visit to read its feedback and messages.

## How estimates change

Estimated wait equals remaining consultation time plus the average consultation duration for each waiting person ahead. Position 1 means next in line, even if the current consultation is still going. Suggested arrival subtracts the lead time, with the earliest suggestion being now.

**Example** — The current consultation has 4 minutes left. Two waiting patients are ahead of you. At 10 minutes per visit your estimated wait is 24 minutes. With a 10-minute lead, aim to arrive in 14 minutes.

| Event | Result |
| --- | --- |
| Consultation runs over | The estimate rolls forward in five-minute increments until staff advance the queue. |
| Staff add a delay | Adds five minutes beyond the current adjusted estimate. |
| Timed break | 5, 10, 15, 30 or 60 minutes. Remaining break time counts toward the estimate. The schedule resumes at expiry. |
| Indefinite pause | Wait for staff to resume. Calling is disabled during a pause. |
| Patient reports running late | 5, 10, 15, 20, 30 or 60 minutes. Others move ahead. The patient checks in to rejoin at the back. Time alone does not restore a place. |
| Staff put a visit on hold | Staff return it to the back of the queue. |
| Patient cancels | Removes a waiting or held visit. A current consultation cannot be cancelled from the patient link. |

## Voice and phone alerts

**Voice alerts** starts **On** with **Both** selected for new visits. Opening the page prepares audio automatically without playing a test. The switch shows the patient’s preference. Browser permission and speaker volume can still affect playback. If **Enable calls & hear my token** appears while waiting, tap it once to hear your token and prepare subsequent calls. When already next or called, tap **Play reminder** or **Play my call** if prompted. A tap on the token card can also prepare audio. A blocked alert can retry on that tap, or the patient can use the explicit playback button.

The first reminder is for **next in line**. A visible visit page attempts a spoken call in **Telugu then English** on each new staff call. The phone uses bundled recordings. The language buttons allow manual playback. **Stop this message** ends one playback. Turning **Voice alerts** off mutes future calls for the visit in this browser session. Switching back on while the patient is next or called plays the current alert.

| Staff status | What to do |
| --- | --- |
| Pending or no confirmation | Open the correct private QR on the phone, check connectivity and keep the page visible. |
| Received | The page saw the call. Check for a playback prompt. |
| Muted | Switch **Voice alerts** on or tap **Unmute & play my call**. |
| Blocked | Tap **Play my call** directly. Try a full browser if the scanner opens an embedded view. |
| Playing | Playback started. Check media volume, Bluetooth output and whether the patient heard it. |

Background alerts use Web Push and require permission. On iPhone follow the page instructions to add QSaathi to the Home Screen, launch it from there, then enable alerts. On Android use a supported browser and allow notifications. Test on the actual device. Locked-screen speech is not guaranteed. Keep a reception fallback for missed calls.

## Shared screens, feedback and messaging

- **Registration & TV** generates separate links for a shared registration QR and a waiting room display. The TV shows doctors, locations and current/next tokens without patient names. Disabling shared links invalidates both.
- Completed visits accept one rating from 1 to 5 and an optional comment up to 300 characters while the visit key is valid. Manager and Owner see feedback in the selected doctor’s **History**. Clearing history removes that feedback.
- WhatsApp shows previews unless the deployment is configured for live messages and the visit has opted in. **Accepted** means the provider accepted a request. Delivery remains unverified.

Implementation details live in [model.js](../app/model.js), [lobby-model.js](../app/lobby-model.js) and [voice.jsx](../app/visit/voice.jsx).

## Contacts

Only the platform owner can open the cross-hospital directory. It includes archived doctors, inactive hospitals and available closed or active visits. Demo desks are excluded. Cleared history cannot be reconstructed.

- **Patients** groups visits by normalized name and mobile number across the selected hospitals. A shared phone with different names produces different entries. Missing numbers count separately. These are estimates. Two people sharing a name and number may be grouped together.
- **Returning** requires one completed visit plus another completed or active visit within the filters. Cancelled visits remain in history and do not count toward repeat visits.
- **Doctors** lists hospital, room, floor, status, planned duration and arrival lead. Reception can enter a mobile when adding a doctor. Manager or Owner can update the number in the hospital desk settings. Existing profiles may have no number.
- Dates use IST and represent closure for past visits, start for a current consultation, or registration for waiting and held visits. Older visits missing timestamps appear without a date and are excluded from date searches. Searching a doctor or filtering by hospital narrows the history being counted.
- Full mobile numbers in Contacts are hidden again after 30 seconds or when the tab goes into the background. Use the owner audit log to review mobile lookups.

## Hospital staff access

Managers open **Staff access** on the hospital desk to grant or revoke Reception and assigned Doctor logins. The list excludes managers, other hospitals and patient data. A copied invitation contains login instructions and a hospital link. Granting access does not send email. Only Super Admin manages managers. See [permissions](SECURITY.md).

## Staff sign-in

With automatic sync configured, save the staff role once. Super Admin can check Staff access and use Sync now. Share the hospital link privately. The staff member requests a code at sign-in. Removing the last enabled role removes the email from the managed group. Manual and ChatGPT sign-in setups remain available.

### Staff profiles

Enter a name when granting Reception or Manager access. During hospital creation the manager contact name also supplies the initial profile name when a manager login is created. Later contact edits do not rename an account. Super Admin can open **Staff access** and choose **Add name** or **Edit name** without revoking the login. Managers can enter a receptionist’s name during the grant.

The desk shows the signed-in staff member’s name and role beside the hospital name, including before the first doctor is added. Select the profile to check the email and hospital. Existing unnamed accounts display their own email until named.
