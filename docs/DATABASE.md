# Database reference

[Project guide](README.md) · [Drizzle schema](../db/schema.ts) · [SQL migrations](../drizzle/)

The Worker uses a D1 binding named `DB`. Relationships below are maintained by application code. The two main tables store JSON in text columns.

| Table | Identity and fields | Use |
| --- | --- | --- |
| `registry` | `id=1`, `rev`, `data` | Hospitals, members, limits, plan details, defaults, next ID and the last 250 directory events. |
| `desk` | Hospital ID, `rev`, `data` | One document per hospital, including doctor profiles, queues, history and shared link keys. |
| `desk` reserved row | **ID 2** | Web Push public and private key material. Never treat it as a hospital or include its contents in diagnostics. |
| `devices` | `ticket` primary key, `subscription`, `expires`, `tested`, `reminded` | One push subscription per visit. Re-enabling on another device replaces the stored subscription. |
| `push_issues` | Auto ID, `hospital`, `at`, `failures` | Failure counts used by the admin dashboard. |
| `call_receipts` | Call `id`, integer `phase`, `expires` | Created on demand by [delivery.js](../app/delivery.js). Missing from the Drizzle schema and initial migrations. |

## Relationships and lifetime

- Hospital 1 starts with demo data on first initialization. New hospital IDs start at 3. The directory hospital ID selects the desk row. Staff doctor assignments reference a doctor array index. Archiving preserves indexes.
- Each doctor has `q` (waiting), `held`, `current`, `past` and `log`. A visit moves between these collections. Completed feedback lives on the history entry. WhatsApp logs are capped at 300 per doctor.
- A visit key is issued for 24 hours. The first hospital uses a UUID and later hospitals prefix it with their ID and a dot. Shared registration and TV keys stay valid until disabled or replaced.
- Each call ID maps to its highest recorded phase, from 0 received through 1 muted, 2 blocked and 3 playing. Expired receipts are filtered and opportunistically removed. Expiration of a link does not erase history.
- Desk writes compare the stored revision before replacing JSON. Queue commits reject serialized state over 550,000 characters. Registry edits require fewer than 500,000. These are application guards. See [commit.js](../app/commit.js) and [registry.js](../app/registry.js).

## Schema changes and diagnostics

Apply the numbered SQL files once, in order. 0000 creates desk, 0001 devices, 0002 push issues and registry, 0003 the reminder field and 0004 the test field. For future schema edits run `npm run db:generate`, inspect the SQL and test upgrading a disposable database with existing rows. Coordinate any migration for the runtime-created table with existing installations.

These read-only checks avoid patient fields and key material.

```sql
SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name;
SELECT id, rev, length(data) AS characters FROM desk WHERE id <> 2;
SELECT hospital, SUM(failures) AS failed FROM push_issues GROUP BY hospital;
```

Back up securely before migrations or history cleanup. Verify restore in isolation with outbound messaging disabled. Clearing history deletes closed visits, feedback and messages for that doctor. Confirm the hospital’s retention requirements first.

## Contact storage

Doctor documents may include `mobile` and new visits record `registeredAt` in epoch milliseconds. Both fields are optional on earlier data. No SQL migration is required. The owner directory reads existing desk documents on demand and groups matching records in memory. Pagination limits response size, but a directory request still reads all hospital desks. Monitor query costs and response times as the hospital count grows. A reveal checks desk revision and writes to the bounded registry event list before returning the phone.

## Daily counter and visit identity

The doctor JSON stores `tokenDay` (YYYY-MM-DD in India) and `n` (last issued number for that day). Registration writes the counter and queue entry in one revision-checked desk update. The first allocation on an older desk uses retained registration timestamps, falling back to self-registration time, original ticket lifetime estimates or closure time when needed. Earlier history that was already deleted cannot be reconstructed.

Each new visit has a permanent random `visitId` distinct from its expiring QR key and per-call IDs. A message log entry carries the same visit ID. Legacy visits and messages use a doctor-scoped `legacy:` prefix plus the previously unique historical token. The migration is lazy and requires no SQL schema changes. Never join history by display token alone.

## Staff sync state

Optional registry JSON field staffSync holds status, target group ID, completion timestamp or a temporary lease ID and expiry. Changes use registry revision checks. No migration or credential storage is needed.

Hospital memberships can include displayName for Manager and Reception. Missing names remain valid. The desk falls back to the verified membership email. No schema change is needed.
