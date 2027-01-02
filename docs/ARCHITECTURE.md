# Architecture

[Project guide](README.md) · [API](API.md) · [Storage](DATABASE.md)

React screens use Vinext routes served by a Cloudflare Worker. D1 holds shared state across devices. The staff desk and patient phone communicate through that state.

```mermaid
flowchart LR
  A[Owner] --> B["/admin/api"]
  C[Reception and doctor] --> D["/api"]
  E[Patient phone] --> F["/track"]
  G[Registration and TV] --> H["/lobby"]
  B --> I[(D1)]
  D --> J[Queue commit]
  F --> J
  H --> J
  F --> I
  H --> I
  J --> I
  J --> K[Web Push and optional WhatsApp]
```

## A call from reception to the phone

1. [Reception](../app/page.jsx) or the [doctor console](../app/doctor.jsx) submits a queue action to [the staff route](../app/api/route.js). The server checks identity, hospital membership, action, doctor and revision.
2. [Queue rules](../app/model.js) assign a new call ID on an advance or recall. [Commit](../app/commit.js) saves the changed desk before attempting notifications. A failed notification can coexist with a successful queue change.
3. [Visit refresh](../app/visit/refresh.js) polls the private track endpoint about every two seconds when visible and schedules slower checks when hidden. Browsers may suspend those checks. [Push delivery](../app/notifications.js) and the [service worker](../public/alerts.js) provide a separate notification path.
4. [Phone event selection](../app/visit/phone-call.js) distinguishes next, called and recalled events. [Voice](../app/visit/voice.jsx) requests a combined recording on a visible, unmuted page. [Recordings](../app/visit/recordings.js) assemble MP3 fragments locally. Audio preparation runs on page entry, foreground return and user interaction. Android automatic announcements prefer an already running Web Audio context and fall back to the audio element. Manual taps start the audio element directly. If the element fails, the player can resume a suspended context with a bounded wait. A blocked event can retry once automatically when audio becomes ready or the patient taps the token card. A delayed retry is scoped to the current event and respects the mute switch.
5. The phone posts a receipt keyed to the current call. [Delivery](../app/delivery.js) adds the highest recorded phase to the staff response. The [repeat-call control](../app/recall.jsx) displays it. This indicates browser activity, never proof of hearing.

## Consistency and failure handling

- The staff desk refreshes about every five seconds. A separate staff-side reminder check runs at 15-second intervals. These timers depend on an active client.
- A desk revision covers the entire hospital. Two doctors changing different queues can still conflict. Reload before retrying, especially after a timeout.
- [Registry](../app/registry.js) filters data by role. [Lobby projections](../app/lobby-model.js) construct public responses separately. Preserve these boundaries when adding fields.
- The [Worker entry](../worker/index.ts) and [Vite config](../vite.config.ts) belong to the runtime. The [framework notes](../FRAMEWORK.md) describe the starter. See [deployment](DEPLOYMENT.md) for the application-specific gaps.

## Owner contact flow

[Contacts](../app/admin/contacts.jsx) requests paged, masked data separately from the dashboard through the owner API. [Directory logic](../app/admin/directory.js) applies filters, groups visits and checks the desk revision again before revealing a number. A reveal increments the registry revision. The admin dashboard reloads when leaving Contacts.

## Daily allocation

Both the desk and self-registration use [the queue model](../app/model.js) to determine the next available number for the server's IST day. The client preview uses the same calculation. A revision conflict prevents stale registrations from overwriting a newer counter. The desk reloads on conflict and the lobby retries from fresh state. History, mobile lookups and message recipients use visit identity even when the visible number repeats. No cron job or daily deletion is involved.

## Staff sign-in

The managed build uses the existing Sites gateway. The independent build uses [Access verification](../app/identity.js) on the desk and owner APIs. Authentication precedes the registry lookup. [Manager changes](../app/api/team.js) check current hospital membership, enforce role limits and update the same registry as Super Admin with revision checks against both the registry and the doctor list. No additional tables are needed.

## Staff email reconciliation

Grant, revoke, hospital activation changes and initial manager assignment mark the registry pending in the same write. The Worker leases the update for one minute, reads the dedicated Access group and replaces changed membership with the union of enabled staff and owner. Concurrent edits keep pending status. Staging retries incomplete work every five minutes. Owner sync also checks for external drift.

## Staff profiles

The desk projects the signed-in hospital membership into the header. Super Admin can rename a staff profile through the existing revision-checked directory write. A name-only edit does not trigger email reconciliation.

## Room sharing

[Doctor form](../app/doctor-form.jsx) checks the active roster in the current hospital using the normal room and floor labels. The desk API uses the same roomOccupants helper and requires an explicit confirmRoomSharing boolean set to true for shared assignments, including identical doctor names. The warning lists active doctors and queue codes, excluding the record being edited. Cancel keeps the form without submitting. A confirmed save still checks the role, roster revision and doctor limit. The confirmation flag is never stored.
