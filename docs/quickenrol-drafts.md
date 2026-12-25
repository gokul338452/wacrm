# QuickEnrol drafts and roles

Every draft here is **inactive**. The text lives in
[`src/lib/drafts/quickenrol-drafts.ts`](../src/lib/drafts/quickenrol-drafts.ts).
The Flows and Broadcasts pages show them for review with sending switched off,
and Daily updates uses the university update wording. None can send anything. An admin has to review the wording and create
the real item by hand.

Rules for all drafts: Malayalam and English, UG/PG only, no job promise, and no
fees or dates. A counsellor confirms those.

| Draft | Type | State |
| --- | --- | --- |
| Welcome | Automation | `is_active: false` |
| Course enquiry | Flow | `status: "draft"`, manual trigger |
| Fee follow-up | Broadcast text | `status: "draft"`, no audience or schedule |
| Admission reminder | Message text | `status: "draft"` |
| University update | Broadcast text | `status: "draft"`, filled in per lead on Daily updates |
| AI agent | AI prompt | `is_active: false`, `auto_reply_enabled: false` |

## Text

**Welcome:** Namaskaram, QuickEnrol-ilekku swagatham. Ethu course aanu
nokkunnathu? UG / PG?

**Course enquiry:** asks qualification, preferred course, then online or
distance. It ends by saying a counsellor will confirm eligibility and fees, and
hands over to a person.

**Fee follow-up:** Fee details counsellor confirm cheyyum. Ningalkku suitable
time eppozhanu?

**Admission reminder:** Admission formalities pending aanu. Documents ready
aano? Counsellor help cheyyum.

**AI agent:** same rules. Hands over to a person on payment, documents or anger.
Never collects Aadhaar, bank details or OTPs. Never promises a job.

## Roles

| Role | Who | Access |
| --- | --- | --- |
| `owner` | Gokul | Everything |
| `admin` | Manager | Everything except deleting the account or transferring ownership |
| `agent` | Sales team | Leads and follow-ups assigned to them. Can add leads, and move to Trash only leads they added |
| `viewer` | Read-only | Cannot change anything; the lead rules currently show viewers no leads |

Inbox, contacts, pipelines (deals), broadcasts, automations, flows and AI agents
are for the owner and admins only (`src/lib/auth/staff-access.ts`, migrations
091 and 092). Sales staff get their work through assigned **leads**.
Only the owner and admins can restore or permanently delete a lead, or see the
WhatsApp area of the dashboard (`src/lib/leads/permissions.ts`, migration 097).

## WhatsApp

Connecting WhatsApp is **paused** until the staff are ready and the display name
QuickEnrol Education is settled. Do not connect any number before then.
