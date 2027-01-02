# Application API

[Project guide](README.md) · [Security](SECURITY.md)

These are same-origin application routes. POST requests use JSON and the listed `x-queue` value. This header identifies the request type. Authorization still requires a verified staff session or a valid link key.

| Route | Methods | POST header | Scope |
| --- | --- | --- | --- |
| [Admin](../app/admin/api/route.js) `/admin/api` | GET, POST | `owner` | Platform owner |
| [Desk](../app/api/route.js) `/api?hospital=<id>` | GET, POST | `desk` | Hospital staff |
| [Visit](../app/track/route.js) `/track` | POST | `ticket` | Individual visit key |
| [Lobby](../app/lobby/route.js) `/lobby` | POST | `lobby` | Registration or TV key |

## Owner and staff

For manager delegation send a desk POST with `action: "team"`, `hospitalId` and `operation: "list"`. The list includes Reception and Doctor memberships, active doctor IDs, `directoryRev` and `deskRev`. Send both revisions and email for `grant` and `revoke`. Grants require role Reception or Doctor. Doctor grants require the integer `doc` ID from this list, which can differ from the visible queue index. A 409 requires reloading the list and confirming the intended change. Manager mutations are logged with the actor and hospital. Access policies are managed separately in Cloudflare.

GET the current admin overview before writing. POST includes its `rev`, an action and target `id` for existing hospitals. Actions are `create`, `edit`, `toggle`, `settings`, `plan`, `grant` and `revoke`. Grant takes an email, role and a doctor index for Doctor accounts. See [directory validation](../app/registry.js).

GET the desk for the selected hospital. The response includes `rev`, `hospitalId`, `role`, visible `docs`, `now` and notification information. For ordinary writes send that revision, the same hospital ID and the zero-based visible doctor index. Doctor accounts are scoped server-side. The following fictional POST body repeats an active call.

```json
{"action":"recall","hospitalId":3,"rev":17,"doc":0,"token":"A-19","visitId":"<visit-id-from-current>"}
```

| Actions | Other inputs and effects |
| --- | --- |
| `doctor`, `settings`, `archive` | For creation or editing supply name, room, floor, minutes and lead. For a shared assignment send `confirmRoomSharing: true` only after staff confirmation. Missing confirmation returns 400. |
| `add` | name, phone, here and opt. Refresh the returned desk to identify the ticket. |
| `next`, `finish`, `recall` | Advance, finish or repeat. Only recall needs the current token. |
| `pause`, `resume`, `break`, `delay` | Break takes duration in minutes. Delay adds five minutes. |
| `ticket`, `here`, `hold`, `return`, `cancel`, `stop`, `update` | Target a token. Stop disables WhatsApp updates. |
| `links`, `reset`, `clear` | Toggle shared links, clear a doctor’s history or remove demo data. Check permissions before use. |
| `reminders` | Separate dispatch check with hospitalId. No doctor index or revision required. |

### Selecting a visit

For actions targeting a token, send the selected row’s `visitId` with its token whenever provided. A conflicting visit ID fails. A token-only request for a reused number is rejected when ambiguous. Reload the desk and reselect the row. The staff desk revision still applies. Private patient requests continue to use only their visit key. Pass Contacts references through unchanged, including the visit ID for patient lookups.

## Patient and lobby requests

The page reads the key from the URL fragment and sends it in the JSON body. Replace placeholders only within an authorized test session. Each object below is a separate request body.

```json
{"action":"status","key":"<visit-key>"}
```

Active status includes hospital, patientName, token, doctor, room, state and timing fields. A completed visit returns `completed` and `submitted`. Other actions include `late` with duration, `arrive` after a reported delay and `cancel`. Push setup uses `key`, `enable`, `check`, `test` and `disable`, passing a browser subscription in `sub` when needed.

```json
{"action":"receipt","key":"<visit-key>","sub":{"id":"<current-call-id>","phase":"playing"}}
```

```json
{"action":"feedback","key":"<visit-key>","sub":{"rating":5,"comment":"Clear directions"}}
```

For the lobby, `join` returns doctor choices and `tv` returns the token board using a separate key. Registration returns a private `key` for the new visit.

```json
{"action":"register","key":"<join-key>","code":"A","name":"Test Patient","phone":"<test-mobile>"}
```

## Recovery

| HTTP | Client action |
| --- | --- |
| 400 | Correct invalid input or a queue rule violation. |
| 403 | Verify staff access or the route header. |
| 404 | Check the enabled hospital and shared link. |
| 409 | Refresh and inspect current state before retrying. Avoid blindly replaying a registration or advance. |
| 410 | The ticket is unavailable or the action is no longer available. Check with reception. |

A successful HTTP response does not confirm audible playback or provider delivery. Inspect the relevant response fields and staff receipt.

## Owner contacts

Use POST `/admin/api` with the owner session and `x-queue: owner`. Keep search terms out of URLs. The following example lists masked contacts with a zero-based page and optional filters.

```json
{"action":"contacts","view":"patients","hospital":"3","doctor":"3-A","date":"2027-01-01","search":"Test","page":0}
```

Views are `patients`, `returning` and `doctors`. Clear date when selecting doctors. Read the doctor filter IDs from `options`. The result includes filtered totals, page metadata and up to 12 entries. Send `action` equal to `reveal` with the selected row’s exact `ref` object for a logged lookup. Refetch after 409. These two actions use their own revision checks instead of the ordinary admin edit payload.

Desk actions `doctor` and `settings` accept optional `mobile`. Omission preserves an existing value. An empty string clears it.

## Staff email sync

Owner overview and manager team results include emailSync (manual, pending, updating, failed, synced or null on Sites). An owner can POST action sync with current rev and the usual owner header to /admin/api. No client-supplied group, credentials or address list is accepted. A saved role remains committed if the provider fails. Check sync status separately.

Only owners receive emailIssue on sync failures. It contains a fixed diagnostic or HTTP status. Provider response bodies and credentials are excluded.

## Staff profiles

Manager and Reception desk results include profile with name and email for the signed-in membership only. Grants accept displayName (up to 64 characters). Owner action renameStaff takes id, email, displayName and rev. It preserves role, email and Cloudflare membership.
