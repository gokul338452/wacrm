import {
  BROCHURE_CATALOG,
  findBrochure,
  type BrochureEntry,
} from '@/lib/drafts/brochure-catalog'
import { supabaseAdmin } from './admin-client'
import type { ChatMessage } from './types'
import { asksFee, detectChoice, type Course, type University } from './university-fees'

// ============================================================
// Course brochure delivery: picks the exact PDF and prepares the WhatsApp
// document message. NOTHING HERE SENDS. The auto-reply bot hands every
// brochure request to a person, with the matched file name in the note.
//
// A student only ever gets the PDF file itself. The payload refers to it by
// Meta media id, so there is no link that could reach a student.
// ============================================================

/** Private bucket for the PDFs, laid out as "<University>/<catalog file>". */
export const BROCHURE_BUCKET = 'course-brochures'

export interface BrochureMatch {
  university: University
  /** Catalog course name, e.g. "MBA Finance". */
  course: string
  /** Catalog file. Internal: never shown to a student. */
  file: string
  /** File name the student sees. */
  filename: string
}

export type BrochureResult = { status: 'matched'; match: BrochureMatch } | { status: 'handoff' }

const BROCHURE_WORDS = /\b(?:bro(?:chure|sure|ucher|cher)|prospectus|pdf)\w*|ബ്രോഷ|ബ്രോഷർ/i
const DETAILS_WORDS = /\b(?:course\s+)?details?\b|ഡീറ്റെയ|വിവരങ്ങ/i

/** The newest student turn asks for a brochure or course details. */
export function hasBrochureIntent(messages: ChatMessage[]): boolean {
  const latest = messages.filter((m) => m.role === 'user').at(-1)?.content ?? ''
  // "Fee details" is a fee question, not a brochure request.
  return BROCHURE_WORDS.test(latest) || (DETAILS_WORDS.test(latest) && !asksFee(latest))
}

// ------------------------------------------------------------
// Exact catalog match
// ------------------------------------------------------------

const DEGREES: Record<string, Course> = {
  bca: 'BCA', bba: 'BBA', bcom: 'B.Com', ba: 'BA', mba: 'MBA', mca: 'MCA', mcom: 'M.Com', ma: 'MA', msc: 'M.Sc',
}

/** Words that say nothing about the specialisation. */
const FILLER = new Set(['and', 'of', 'in', 'the', 'online', 'career'])

const SAME_WORD: Record<string, string> = {
  honours: 'hons', honors: 'hons', maths: 'mathematics', math: 'mathematics', tech: 'technology', jmc: 'journalism',
}

function specialisationWords(text: string): string[] {
  return (
    text
      .toLowerCase()
      // "More information please" is not the Information Technology course.
      .replace(/\binformation\b(?!\s+tech)/g, ' ')
      .split(/[^a-z]+/)
      .filter((w) => w && !FILLER.has(w))
      .map((w) => SAME_WORD[w] ?? w)
  )
}

/** Split "MBA Finance" into its degree and specialisation words. */
function parseCourse(course: string): { degree: Course; words: Set<string> } | null {
  const [first, ...rest] = course.split(' ')
  const degree = DEGREES[first.toLowerCase()]
  // "BBA MBA Combo" names two degrees: left for a person to share.
  if (rest.some((w) => DEGREES[w.toLowerCase()])) return null
  return degree ? { degree, words: new Set(specialisationWords(rest.join(' '))) } : null
}

const CATALOG: [string, readonly BrochureEntry[]][] = Object.entries(BROCHURE_CATALOG)

/** Every known specialisation word, plus common ones no brochure covers. */
const SPECIALISATIONS = new Set([
  ...CATALOG.flatMap(([, entries]) => entries.flatMap((e) => [...(parseCourse(e.course)?.words ?? [])])),
  'agriculture', 'aviation', 'biology', 'chemistry', 'commerce', 'education', 'fashion', 'geography', 'law',
  'malayalam', 'philosophy', 'physics', 'psychology', 'statistics', 'taxation', 'tourism', 'zoology',
])

const sameWords = (a: Set<string>, b: Set<string>) => a.size === b.size && [...a].every((w) => b.has(w))

/**
 * Exact brochure for the chosen university and course. Every specialisation
 * word the student used must match the entry, both ways: "MBA Finance" never
 * gets the plain MBA brochure, and a plain "MBA" never gets "MBA General".
 * Null until both are chosen; "handoff" when nothing verified matches.
 */
export function resolveBrochure(messages: ChatMessage[]): BrochureResult | null {
  const choice = detectChoice(messages)
  if (!choice) return null
  const { university, course, courseText } = choice
  // "Business administration" spells out the degree, not a specialisation.
  const asked = courseText.replace(/\b(?:of|in)\s+(?:business\s+administration|computer\s+applications?|commerce|science|arts)\b/gi, ' ')
  const words = new Set(specialisationWords(asked).filter((w) => SPECIALISATIONS.has(w)))

  const entries = CATALOG.find(([name]) => name === university)?.[1] ?? []
  const matches = entries.filter((e) => {
    const parsed = parseCourse(e.course)
    return parsed?.degree === course && sameWords(parsed.words, words)
  })
  if (matches.length !== 1) return { status: 'handoff' }

  // The catalog lookup is what withholds entries that need verification.
  const file = findBrochure(university, matches[0].course)
  if (!file) return { status: 'handoff' }
  return {
    status: 'matched',
    match: {
      university,
      course: matches[0].course,
      file,
      filename: `${university} ${matches[0].course} Brochure.pdf`,
    },
  }
}

// ------------------------------------------------------------
// PDF source + document payload (dry run)
// ------------------------------------------------------------

export type BrochurePdfSource = (match: BrochureMatch) => Promise<Uint8Array | null>

/** Reads the PDF from CRM storage. Null while the bucket or file is missing. */
export const storagePdfSource: BrochurePdfSource = async ({ university, file }) => {
  const { data, error } = await supabaseAdmin()
    .storage.from(BROCHURE_BUCKET)
    .download(`${university}/${file}`)
  return error || !data ? null : new Uint8Array(await data.arrayBuffer())
}

const isPdf = (bytes: Uint8Array) => new TextDecoder('latin1').decode(bytes.subarray(0, 5)) === '%PDF-'

export interface PreparedBrochure {
  filename: string
  mimeType: 'application/pdf'
  /** To upload to Meta, which returns the media id for the payload. */
  bytes: Uint8Array
}

/** The PDF ready to upload, or null, which means a person takes over. */
export async function prepareBrochure(
  match: BrochureMatch,
  source: BrochurePdfSource = storagePdfSource,
): Promise<PreparedBrochure | null> {
  try {
    const bytes = await source(match)
    if (!bytes || !isPdf(bytes)) return null
    return { filename: match.filename, mimeType: 'application/pdf', bytes }
  } catch (err) {
    console.warn('[ai brochure] PDF not available:', err instanceof Error ? err.message : err)
    return null
  }
}

/** WhatsApp document message for an uploaded PDF. Builds the body only. */
export function buildBrochureDocumentPayload(args: { to: string; mediaId: string; filename: string }) {
  // A media id is digits; refusing anything else keeps links out.
  if (!/^\d+$/.test(args.mediaId)) throw new Error('A brochure needs an uploaded media id, not a link.')
  return {
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    to: args.to,
    type: 'document',
    document: { id: args.mediaId, filename: args.filename },
  } as const
}

// ------------------------------------------------------------
// Prompt block
// ------------------------------------------------------------

const NO_LINK = 'Never write any link, web address, file path or Google Drive mention, and do not invent brochure contents.'

const SAME_COURSE = 'Never ask whether the student wants to look at another course or university ("വേറെ course നോക്കുന്നുണ്ടോ").'

const HANDOFF_CONTEXT =
  'Brochure request: there is no verified brochure for exactly this university and course. ' +
  'Say "check ചെയ്തിട്ട് share ചെയ്ത് തരാം" and nothing that implies a file is attached. ' +
  `Do not offer another course's or university's brochure. ${SAME_COURSE} A person takes over after this message. ${NO_LINK}`

const matchedContext = ({ university, course }: BrochureMatch) =>
  `Brochure request: the verified brochure PDF for ${university} ${course} is available and is shared as a file, separately from this text. ` +
  `Say "Brochure-ഉം details-ഉം share ചെയ്ത് തരാം" for that university and course, then ask one question about that SAME course only: ` +
  'the student\'s qualification or, if already given, the next step (application start or a short counsellor call). ' +
  `${SAME_COURSE} ${NO_LINK}`

export interface BrochureReply {
  result: BrochureResult
  context: string
}

/** Brochure block for `buildSystemPrompt`, or null when none was asked for. */
export function buildBrochureReply(messages: ChatMessage[]): BrochureReply | null {
  if (!hasBrochureIntent(messages)) return null
  const result = resolveBrochure(messages)
  if (!result) return null
  return {
    result,
    context: result.status === 'matched' ? matchedContext(result.match) : HANDOFF_CONTEXT,
  }
}

/** Last guard on a brochure reply: drop any link the model still wrote. */
export function removeLinks(text: string): string {
  return text
    .replace(/\[([^\]]*)\]\((?:https?:\/\/|www\.)[^)]*\)/gi, '$1')
    .replace(/(?:https?:\/\/|www\.)\S+|\b(?:[\w-]+\.)+(?:com|in|org|net|online|edu|gl|ly|app)\/\S*/gi, '')
    .replace(/[ \t]{2,}/g, ' ')
    .trim()
}
