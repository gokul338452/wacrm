# QuickEnrol drafts and roles

Everything here is **inactive**. The text lives in
[`src/lib/drafts/quickenrol-drafts.ts`](../src/lib/drafts/quickenrol-drafts.ts),
which also fills the starter templates on the Automations and Flows pages. A
template only pre-fills the builder, and what an admin saves starts OFF.
Deploying does not change automations already saved in an account. Edit those on
the Automations page.

Rules for all wording: Malayalam and English, UG/PG only, no job promise, no
fees or dates, and fees only from the university's official portal. The welcome
is in the first message only. No other message greets or uses an honorific. The
name is used once, in message 3. A person handles payment and documents.

| Item | Where | State |
| --- | --- | --- |
| Welcome / Enquiry (messages 1 to 3, then 2 PDF documents) | Flow template | saved as `draft` |
| Welcome Message (messages 1 and 2, then a counsellor) | Automation template | saved OFF |
| Follow-up Reminder (4 hours, next day) | Automation template | saved OFF |
| Out of Office, Lead Qualifier | Automation templates | saved OFF |
| Course enquiry | Flow draft for review | `status: "draft"`, manual trigger |
| Fee follow-up, Admission reminder | Text drafts | `status: "draft"` |
| University update | Text draft | filled in per lead on Daily updates |
| AI agent | AI prompt | `is_active: false`, `auto_reply_enabled: false` |

## Broadcast audiences

The Broadcasts page groups the leads into three audiences, each with a draft
message. It only reads leads. Sending is OFF: no audience can be sent from there.
The rules are in `src/lib/leads/audiences.ts`.

- **Converted students:** Admission Done, split by university.
- **Pending admission:** Interested and Follow Up.
- **Non-responding:** Not Picked Up, without wrong numbers. This is what staff
  recorded about calls. The CRM has no WhatsApp no-reply signal.
- Trashed, disabled and Not Interested leads are in none. No lead is in two.
- The University field decides the university. If it is blank or says only
  "Manipal", the course and note are read. None, several, or Manipal without
  Jaipur or Sikkim is **Unknown university**.

## Welcome / Enquiry flow

1. The welcome.
2. Asks for the name and waits for the reply.
3. Uses the name once and says the brochure and details are coming.
4. Sends `Quickenrol Brochure.pdf`, then
   `Quickenrol University Assessment Report.pdf`.
5. Hands over to a person.

No message in this flow mentions a portal. The PDFs are public files in
`public/assets/`. Do not activate the flow unless both URLs return
`200 application/pdf`.

## What the engines can and cannot do

- Only a **flow** can wait for a typed reply and save it, so the welcome
  chat is a flow and the name is `{{vars.name}}`. `{{name}}` is not a variable and
  renders blank. Automations have no name variable.
- Only an **automation** can wait for hours, so the follow-ups are an automation.
  It is a timer: it **cannot tell whether the customer replied**, and would send
  to everyone. Do not switch it on until that is supported.
- The next-day message is set 19 hours after the first follow-up (23 hours after
  the first message), because WhatsApp refuses free text after 24 hours.
- Waits need something to call `/api/automations/cron` on a schedule.
- Use the Welcome / Enquiry flow **or** the Welcome Message automation, never
  both, or messages 1 and 2 go out twice.

**AI agent:** a friendly, senior counsellor voice, for 7 universities only. Hands
over to a person on payment, documents or anger. Never collects Aadhaar, bank
details or OTPs. Never promises a job. The owner and admins open it from **AI
Agents** in the sidebar. The prompt in code is a draft: it reaches the AI only if
an admin pastes it into the setup page.

**Live fees:** `src/lib/ai/university-fees.ts` reads the current fee from the
official programme page when a student asks the fee of one chosen university and
course. It feeds the playground, the inbox draft and the auto-reply, and it sends
nothing itself. No clear figure means no fee is quoted. After the model writes a
reply, `src/lib/ai/fee-guard.ts` checks every amount in it. If one was not on the
fetched page, the whole reply is replaced and a person takes over. Manipal Jaipur and Sikkim
Manipal are held back (`HELD_BACK`): their pages are never fetched and no figure
is allowed, until their fees are approved. Results are cached for 6
hours. To add a course, add its official page to `FEE_PAGES`. If Amity shows no
rupee fee, a dated snapshot in that file is used, so refresh it when fees change.

**Course brochures:** `src/lib/drafts/brochure-catalog.ts` finds the PDF for an
exact university and course. No match, or an entry marked `needsVerification`,
returns null and a person takes over. Students get the PDF file, never a Drive or
download link. `src/lib/ai/brochure-delivery.ts` matches the request and builds
the WhatsApp document message, but **sends nothing**: the AI replies, then hands
the chat to a person with the file name to attach. Automatic delivery still needs:

1. The PDFs in a private `course-brochures` storage bucket, stored as
   `<University>/<catalog file>`.
2. A step that uploads the PDF to Meta and sends the message with its media id.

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
