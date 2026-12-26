import type { ChatMessage } from './types'

// ============================================================
// Live programme fees from the official university pages.
//
// When a student asks the fee of a university + online course, the reply
// paths call `buildFeeReply`, pass its text to `buildSystemPrompt`, and check
// the generated reply with `guardFeeReply` (fee-guard.ts).
// Only the mapped official pages are ever fetched, nothing about the
// student is sent, and anything uncertain (unmapped course, two
// universities in one message, blocked page, changed layout, conflicting
// figures) yields no figures, so the agent says it will check.
// ============================================================

export type University =
  | 'Shoolini University'
  | 'GLA University'
  | 'Manipal Jaipur'
  | 'Sikkim Manipal'
  | 'LPU'
  | 'Amrita'
  | 'Amity University'

export type Course =
  | 'BCA'
  | 'BBA'
  | 'B.Com'
  | 'BA'
  | 'MBA'
  | 'MCA'
  | 'M.Com'
  | 'MA'
  | 'M.Sc'

/** One figure as stated by the page, e.g. "Semester fee: ₹20,400". */
export type FeeLines = string[]

export interface UniversityFee {
  university: University
  course: Course
  /** Course name as sold, e.g. "MA English". */
  programme: string
  lines: FeeLines
  sourceUrl: string
  fetchedAt: string
  /** Set only when the dated Amity snapshot was used instead of the page. */
  snapshotDate?: string
}

interface Programme {
  url: string
  /** The one subject offered (MA / M.Sc / Amity M.Com). */
  subject?: string
}

const FETCH_TIMEOUT_MS = 8_000
const CACHE_TTL_MS = 6 * 60 * 60 * 1000
const MAX_HTML_BYTES = 5_000_000
const MAX_REDIRECTS = 3
const SNAPSHOT_DATE = '2026-12-26'

const ALLOWED_HOSTS = new Set([
  'shoolini.online',
  'glaonline.com',
  'muj.onlinemanipal.com',
  'smu.onlinemanipal.com',
  'www.onlinemanipal.com',
  'www.lpuonline.com',
  'onlineamrita.com',
  'amityonline.com',
])

/**
 * No fee is fetched or quoted for these, whatever their pages return. The
 * Manipal sites refuse automated requests (403) from some networks and answer
 * others, so a successful fetch is not permission to quote. Remove a name only
 * once Gokul approves its fees; `HELD_BACK_NAME` must change with it.
 */
const HELD_BACK: ReadonlySet<University> = new Set<University>(['Manipal Jaipur', 'Sikkim Manipal'])
const HELD_BACK_NAME = /\b(?:manipal|muj|smu|sikkim)|മണിപ്പാ|മണിപാ|സിക്കിം/i

/** Loose on purpose: a bare "Manipal" counts, without knowing which one. */
export const mentionsHeldBack = (text: string): boolean => HELD_BACK_NAME.test(text)

/** Exact host match, so test./staging hosts and aggregators never pass. */
export function isOfficialFeeUrl(raw: string): boolean {
  try {
    const url = new URL(raw)
    return (
      url.protocol === 'https:' &&
      !url.port &&
      !url.username &&
      !url.password &&
      ALLOWED_HOSTS.has(url.hostname)
    )
  } catch {
    return false
  }
}

const MUJ = 'https://muj.onlinemanipal.com'
const SMU = 'https://smu.onlinemanipal.com'
const LPU = 'https://www.lpuonline.com'
const AMRITA = 'https://onlineamrita.com/program'
const AMITY = 'https://amityonline.com'

/** Official programme pages, verified 2026-12-26. A missing course is not offered. */
export const FEE_PAGES: Record<University, Partial<Record<Course, Programme>>> = {
  'Shoolini University': {
    BCA: { url: 'https://shoolini.online/bca.php' },
    BBA: { url: 'https://shoolini.online/bba.php' },
    'B.Com': { url: 'https://shoolini.online/bcom.php' },
    MBA: { url: 'https://shoolini.online/mba.php' },
    MCA: { url: 'https://shoolini.online/mca.php' },
    MA: { url: 'https://shoolini.online/ma_eng.php', subject: 'English' },
    'M.Sc': { url: 'https://shoolini.online/msc.php', subject: 'Data Science' },
  },
  // Never /faq (conflicting bundled totals) or the legacy /bca/ pages.
  'GLA University': {
    BCA: { url: 'https://glaonline.com/program/online-bca' },
    BBA: { url: 'https://glaonline.com/program/online-bba' },
    'B.Com': { url: 'https://glaonline.com/program/online-bcom-hons' },
    MBA: { url: 'https://glaonline.com/program/online-mba' },
    MCA: { url: 'https://glaonline.com/program/online-mca' },
  },
  'Manipal Jaipur': {
    BCA: { url: `${MUJ}/bachelor-of-computer-applications` },
    BBA: { url: `${MUJ}/bachelor-of-business-administration` },
    'B.Com': { url: `${MUJ}/bachelor-of-commerce` },
    MBA: { url: `${MUJ}/master-of-business-administration` },
    MCA: { url: `${MUJ}/master-of-computer-applications` },
    'M.Com': { url: `${MUJ}/master-of-commerce` },
    MA: { url: `${MUJ}/master-of-arts-economics`, subject: 'Economics' },
    'M.Sc': { url: `${MUJ}/msc-in-mathematics`, subject: 'Mathematics' },
  },
  'Sikkim Manipal': {
    BA: { url: `${SMU}/bachelor-of-arts` },
    BBA: { url: `${SMU}/bachelor-of-business-administration` },
    'B.Com': { url: `${SMU}/bachelor-of-commerce` },
    MBA: { url: `${SMU}/master-of-business-administration` },
    MCA: { url: `${SMU}/master-of-computer-applications` },
    'M.Com': { url: `${SMU}/master-of-commerce` },
    MA: { url: `${SMU}/master-of-arts-english`, subject: 'English' },
  },
  LPU: {
    BCA: { url: `${LPU}/bachelor-of-computer-application-course-online` },
    BBA: { url: `${LPU}/bachelor-of-business-administration-course-online` },
    BA: { url: `${LPU}/bachelor-of-arts-course-online` },
    MBA: { url: `${LPU}/online-mba-course` },
    MCA: { url: `${LPU}/master-of-computer-application` },
    'M.Com': { url: `${LPU}/m-com-course-online` },
    MA: { url: `${LPU}/ma-english-course-online`, subject: 'English' },
    'M.Sc': { url: `${LPU}/online-msc-datascience-course`, subject: 'Data Science' },
  },
  Amrita: {
    BCA: { url: `${AMRITA}/online-bca-course-bachelor-of-computer-applications/` },
    BBA: { url: `${AMRITA}/bachelor-of-business-administration/` },
    'B.Com': { url: `${AMRITA}/bachelor-of-commerce-bcom-online/` },
    MBA: { url: `${AMRITA}/online-mba/` },
    MCA: { url: `${AMRITA}/master-of-computer-applications/` },
    'M.Com': { url: `${AMRITA}/master-of-commerce-mcom-online/` },
  },
  'Amity University': {
    BCA: { url: `${AMITY}/bachelor-of-computer-applications-online` },
    BBA: { url: `${AMITY}/bachelor-of-business-administration-online` },
    'B.Com': { url: `${AMITY}/bachelor-of-commerce-online` },
    BA: { url: `${AMITY}/bachelor-of-arts-online` },
    MBA: { url: `${AMITY}/master-of-business-administration-online` },
    MCA: { url: `${AMITY}/master-of-computer-applications-online` },
    'M.Com': { url: `${AMITY}/master-of-commerce-financial-management-online`, subject: 'Financial Management' },
    MA: { url: `${AMITY}/master-of-arts-journalism-and-mass-communication-online`, subject: 'Journalism' },
    'M.Sc': { url: `${AMITY}/msc-in-data-science`, subject: 'Data Science' },
  },
}

/**
 * Amity shows USD only to visitors outside India. If its page loads without
 * any rupee fee, these official figures (read 2026-12-26) are used instead.
 */
const AMITY_SNAPSHOT: Partial<Record<Course, { total: number; semester: number; oneTime?: number }>> = {
  BCA: { total: 175000, semester: 29200 },
  BBA: { total: 199000, semester: 33200 },
  'B.Com': { total: 115000, semester: 19200 },
  BA: { total: 115000, semester: 19200 },
  MBA: { total: 225000, semester: 56300, oneTime: 207000 },
  MCA: { total: 199000, semester: 49800 },
  'M.Com': { total: 150000, semester: 37500 },
  MA: { total: 190000, semester: 47500 },
  'M.Sc': { total: 275000, semester: 68800 },
}

// ------------------------------------------------------------
// Detection
// ------------------------------------------------------------

/** Manglish case endings typed straight onto a name: "LPUyude", "BCAkku". */
const SUFFIX = '(?:yude|ude|nte|inte|yil|il|ykku|yk|kku|kk|ku)?'
const word = (body: string, flags = 'i') => new RegExp(`\\b(?:${body})${SUFFIX}\\b`, flags)

const UNIVERSITY_PATTERNS: [University, RegExp[]][] = [
  ['Shoolini University', [word('shoolini|shulini|sholini'), /ഷൂലിനി|ശൂലിനി/]],
  ['GLA University', [word('gla'), /ജി\s?എൽ\s?എ/]],
  ['Manipal Jaipur', [word('muj|manipal(?:\\s+university)?[\\s,-]+jaipur|jaipur\\s+manipal'), /മണിപ്പാൽ\s+ജയ്പൂർ/]],
  ['Sikkim Manipal', [word('smu|sikkim(?:\\s+manipal)?'), /സിക്കിം/]],
  ['LPU', [word('lpu|lovely(?:\\s+professional)?'), /എൽ\s?പി\s?യു|ലവ്‌?ലി/]],
  // "Amrita, check ചെയ്തിട്ട്…" addresses a student called Amrita.
  ['Amrita', [/\bamr[iu]th?a(?:yude|yil|ykku)?\b(?!\s*,\s*(?:check|qualification|name|ethu|ഏത്))/i, /അമൃത/]],
  ['Amity University', [word('amity'), /അമിറ്റി/]],
]

const COURSE_PATTERNS: [Course, RegExp[]][] = [
  ['BCA', [word('b\\.?\\s?c\\.?\\s?a\\.?|bachelors?\\s+(?:of|in)\\s+computer\\s+applications?'), /ബി\s?സി\s?എ/]],
  ['BBA', [word('b\\.?\\s?b\\.?\\s?a\\.?|bachelors?\\s+(?:of|in)\\s+business\\s+administration'), /ബി\s?ബി\s?എ/]],
  ['B.Com', [word('b\\.?\\s?com|bachelors?\\s+(?:of|in)\\s+commerce'), /ബി\s?കോം/]],
  ['MBA', [word('m\\.?\\s?b\\.?\\s?a\\.?|masters?\\s+(?:of|in)\\s+business\\s+administration'), /എം\s?ബി\s?എ/]],
  ['MCA', [word('m\\.?\\s?c\\.?\\s?a\\.?|masters?\\s+(?:of|in)\\s+computer\\s+applications?'), /എം\s?സി\s?എ/]],
  ['M.Com', [word('m\\.?\\s?com|masters?\\s+(?:of|in)\\s+commerce'), /എം\s?കോം/]],
  ['M.Sc', [word('m\\.?\\s?sc|masters?\\s+(?:of|in)\\s+science'), /എം\s?എസ്\s?സി/]],
  // Two-letter names are ordinary syllables in lower case, so those need context.
  [
    'BA',
    [
      word('BA|B\\.A\\.?', ''),
      /^\s*ba\s*[.?!]*\s*$/i,
      /\b(?:online\s+ba|ba\s+(?:course|degree|online|fees?|english|economics|history|sociology|political))\b/i,
      word('bachelors?\\s+(?:of|in)\\s+arts'),
      /ബി\s?എ(?![\p{L}\p{M}])/u,
    ],
  ],
  [
    'MA',
    [
      word('MA|M\\.A\\.?', ''),
      /^\s*ma\s*[.?!]*\s*$/i,
      /\b(?:online\s+ma|ma\s+(?:course|degree|online|fees?|english|economics|history|sociology|political|journalism|jmc))\b/i,
      word('masters?\\s+(?:of|in)\\s+arts'),
      /എം\s?എ(?![\p{L}\p{M}])/u,
    ],
  ],
]

const SUBJECT_PATTERNS: [string, RegExp][] = [
  ['English', /\benglish\b|ഇംഗ്ലീഷ്/i],
  ['Economics', /\beconomics\b/i],
  ['Journalism', /\bjournalism\b|\bjmc\b|\bmass\s+comm/i],
  ['Data Science', /\bdata\s?science\b/i],
  ['Mathematics', /\bmath(?:s|ematics)?\b/i],
  ['Financial Management', /\bfinanc(?:e|ial)\b/i],
  [
    'other',
    /\b(?:history|sociology|political|politics|public\s+administration|hindi|malayalam|psychology|philosophy|geography|social\s+work|physics|chemistry|botany|zoology|biology|computer\s+science|information\s+technology|statistics|international\s+finance)\b/i,
  ],
]

const FEE_WORDS =
  /\bfee(?!l|d|t)\w*|\b(?:tuition|cost|price|charges?|emi|how\s+much)\b|\bethra\s+(?:aak|aav|aan|var|roopa|rupa|rs)|ഫീ|ചെലവ്|തുക|എത്ര\s*(?:ആ|രൂപ|വരു)/i

export const asksFee = (text: string): boolean => FEE_WORDS.test(text)

/** "Total?", "exam ethra?": a follow-up when a fee was just discussed. */
const FEE_FOLLOW_UP = /\b(?:total|full|sem|semester|exam|registration|ethra|installments?|discount)\b|എത്ര/i

/** The assistant just asked the student's name, so the reply is a name. */
const ASKED_NAME = /(?<!(?:course|university|college|program(?:me)?)\s)\bname\b[^?]*(?:പറയ|\?)|പേര്/i

const matches = <T>(patterns: [T, RegExp[]][], text: string): T[] =>
  patterns.filter(([, res]) => res.some((re) => re.test(text))).map(([value]) => value)

/**
 * Newest turn that names a value wins. A turn naming several is ambiguous,
 * so it stops the search instead of falling back to an older choice.
 */
function newest<T>(turns: string[], patterns: [T, RegExp[]][]): { value: T; index: number } | null {
  for (let i = turns.length - 1; i >= 0; i--) {
    const found = matches(patterns, turns[i])
    if (found.length > 1) return null
    if (found.length === 1) return { value: found[0], index: i }
  }
  return null
}

export interface FeeRequest {
  university: University
  course: Course
  /** The MA / M.Sc subject the student named, if any. */
  subject?: string
}

export interface CourseChoice {
  university: University
  course: Course
  /** The turn that named the course, plus every later student turn. */
  courseText: string
}

/** University + course the conversation has settled on, or null. */
export function detectChoice(messages: ChatMessage[]): CourseChoice | null {
  const turns = messages.map((m, i) => {
    const previous = messages[i - 1]
    const isNameReply =
      m.role === 'user' &&
      previous?.role === 'assistant' &&
      ASKED_NAME.test(previous.content) &&
      !FEE_WORDS.test(m.content) &&
      matches(COURSE_PATTERNS, m.content).length === 0 &&
      m.content.trim().split(/\s+/).length <= 5
    return isNameReply ? '' : m.content
  })

  const university = newest(turns, UNIVERSITY_PATTERNS)
  const course = newest(turns, COURSE_PATTERNS)
  if (!university || !course) return null
  const courseText = turns
    .filter((_, i) => i === course.index || (i > course.index && messages[i].role === 'user'))
    .join('\n')
  return { university: university.value, course: course.value, courseText }
}

/** The newest student turn that names a university names a held-back one. */
export function choseHeldBack(messages: ChatMessage[]): boolean {
  const named = messages.findLast(
    (m) =>
      m.role === 'user' &&
      (mentionsHeldBack(m.content) || matches(UNIVERSITY_PATTERNS, m.content).length > 0),
  )
  return named !== undefined && mentionsHeldBack(named.content)
}

/** The chosen programme to price, or null. */
export function detectFeeRequest(messages: ChatMessage[]): FeeRequest | null {
  const choice = detectChoice(messages)
  if (!choice) return null
  const { university, course, courseText } = choice

  let subject: string | undefined
  if (['MA', 'M.Sc', 'M.Com'].includes(course)) {
    const subjects = SUBJECT_PATTERNS.filter(([, re]) => re.test(courseText)).map(([name]) => name)
    // Two subjects: treat as one we cannot price.
    if (subjects.length > 0) subject = subjects.length === 1 ? subjects[0] : 'other'
  }
  return { university, course, ...(subject ? { subject } : {}) }
}

/**
 * True when the newest student turn asks a fee, or follows up on one just
 * asked: names a university / course, or says "total?".
 */
export function hasFeeIntent(messages: ChatMessage[]): boolean {
  const user = messages.filter((m) => m.role === 'user').map((m) => m.content)
  const latest = user.at(-1)
  if (!latest) return false
  if (FEE_WORDS.test(latest)) return true
  if (mentionsHeldBack(latest) && FEE_FOLLOW_UP.test(latest)) return true
  const followsUp =
    FEE_FOLLOW_UP.test(latest) ||
    matches(UNIVERSITY_PATTERNS, latest).length > 0 || matches(COURSE_PATTERNS, latest).length > 0
  return followsUp && user.slice(-3, -1).some((text) => FEE_WORDS.test(text))
}

function findProgramme({ university, course, subject }: FeeRequest): Programme | null {
  const programme = FEE_PAGES[university][course]
  if (!programme) return null
  if (subject && programme.subject && subject !== programme.subject) return null
  // A subject we know is not covered by a general page (e.g. SMU M.Com).
  if (subject === 'other') return null
  return programme
}

// ------------------------------------------------------------
// Extraction
// ------------------------------------------------------------

const ENTITIES: Record<string, string> = {
  amp: '&',
  nbsp: ' ',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  ndash: '–',
  mdash: '—',
  rsquo: '’',
}

/** Visible text of a page, one block element per line. */
export function htmlToLines(html: string): string[] {
  return html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style|noscript|svg|template)\b[\s\S]*?<\/\1\s*>/gi, ' ')
    .replace(/<\/?(?:br|p|div|li|tr|td|th|h[1-6]|section|table|ul|ol)\b[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&(?:#x([0-9a-f]+)|#(\d+)|(\w+));/gi, (all, hex, dec, name) => {
      if (name) return ENTITIES[name.toLowerCase()] ?? all
      const code = hex ? parseInt(hex, 16) : Number(dec)
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : ' '
    })
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
}

const RUPEES = /(?:₹|\bRs\.?|\bINR)\s*(\d[\d\s,]*\d)/i

/** First rupee amount in the text. "₹ 1 ,500" and "₹1,35,000" both occur. */
function rupees(text: string | undefined): number | null {
  const digits = text?.match(RUPEES)?.[1].replace(/[\s,]/g, '')
  const value = digits ? Number(digits) : NaN
  return value >= 100 && value <= 2_000_000 ? value : null
}

const inr = (value: number) => `₹${value.toLocaleString('en-IN')}`

/** Lines from the first match of `start` up to the next match of `end`. */
function section(lines: string[], start: RegExp, end: RegExp): string[] {
  const from = lines.findIndex((line) => start.test(line))
  if (from < 0) return []
  const length = lines.slice(from + 1).findIndex((line) => end.test(line))
  return lines.slice(from, length < 0 ? undefined : from + 1 + length)
}

/** Amount on the labelled line, or on the line right after it. */
function amountAfter(lines: string[], label: RegExp): number | null {
  const at = lines.findIndex((line) => label.test(line))
  return at < 0 ? null : (rupees(lines[at]) ?? rupees(lines[at + 1]))
}

/** Per-semester and total figures must agree, or the layout has changed. */
function agrees(semester: number, total: number, course: Course): boolean {
  const semesters = course.startsWith('B') ? 6 : 4
  return Math.abs(semester * semesters - total) <= total * 0.02
}

function shoolini(lines: string[], course: Course): FeeLines | null {
  const indian = section(lines, /fee-?\s*structure/i, /international/i)
  const starts = indian.flatMap((line, i) => (/^regular fees?\b/i.test(line) ? [i] : []))
  // Skip the pay-after-placement plan, a different and higher price. The
  // standard plan says "Pay After Placement: N/A", so match the other row.
  const plans = starts
    .map((from, i) => indian.slice(from, starts[i + 1]))
    .filter((plan) => !plan.some((line) => /before placement/i.test(line)))
  if (plans.length !== 1) return null

  const total = amountAfter(plans[0], /^fee after scholarship/i)
  const semester = amountAfter(plans[0], /^fee per semester/i)
  if (!total || !semester || !agrees(semester, total, course)) return null
  const application = amountAfter(indian, /^application fee/i)
  return [
    `Semester fee: ${inr(semester)}`,
    `Total course fee after scholarship: ${inr(total)}`,
    ...(application ? [`Application fee: ${inr(application)}`] : []),
  ]
}

function gla(lines: string[], course: Course): FeeLines | null {
  const semesterPlan = section(lines, /^semester fee$/i, /^annual fee$/i)
  const totalPlan = section(lines, /^total program(?:me)? fee$/i, /^\*/)
  const semester = amountAfter(semesterPlan, /^tuition fee/i)
  const total = amountAfter(totalPlan, /^tuition fee/i)
  if (!semester || !total || !agrees(semester, total, course)) return null
  const exam = amountAfter(semesterPlan, /^exam fee/i)
  const registration = amountAfter(semesterPlan, /^registration fee/i)
  const alumni = amountAfter(semesterPlan, /^alumni fee/i)
  return [
    `Semester tuition fee: ${inr(semester)}`,
    `Total tuition fee: ${inr(total)}`,
    ...(exam ? [`Exam fee: ${inr(exam)} per semester (extra)`] : []),
    ...(registration ? [`Registration fee: ${inr(registration)} one-time (extra)`] : []),
    ...(alumni ? [`Alumni fee: ${inr(alumni)} one-time (extra)`] : []),
  ]
}

function manipal(label: RegExp) {
  return (lines: string[]): FeeLines | null => {
    for (let i = 0; i < lines.length; i++) {
      if (!label.test(lines[i])) continue
      const near = lines.slice(i, i + 3).find((line) => rupees(line) && !/USD|\$|EMI|month/i.test(line))
      const total = rupees(near)
      if (total && total >= 20_000) return [`Total course fee: ${inr(total)}`]
    }
    return null
  }
}

function lpu(lines: string[]): FeeLines | null {
  const amounts = lines
    .filter((line) => /applicable fee:.*(?:per sem|\/\s*sem)/i.test(line))
    .map((line) => rupees(line.slice(line.search(/applicable fee/i))))
  const semester = amounts[0]
  if (!semester || amounts.some((amount) => amount !== semester)) return null
  const note = lines.find((line) => /fee indicated above includes/i.test(line)) ?? ''
  const exam = rupees(note.match(/includes.*?examination fee.*?(?=excludes|$)/i)?.[0])
  const registration = rupees(note.match(/excludes.*registration fee.*/i)?.[0])
  return [
    `Semester fee: ${inr(semester)}${exam ? ` (includes ${inr(exam)} exam fee)` : ''}`,
    ...(registration ? [`Registration fee: ${inr(registration)} one-time (extra)`] : []),
  ]
}

function amrita(lines: string[], course: Course): FeeLines | null {
  const indian = section(lines, /for indian students/i, /for foreign nationals/i)
  // Here the amount comes on the line before its label.
  const before = (label: RegExp) => {
    const at = indian.findIndex((line) => label.test(line))
    return at < 1 ? null : rupees(indian[at - 1])
  }
  const semester = before(/^semester fee/i)
  const total = before(/^total tuition fee/i)
  if (!semester || !total || !agrees(semester, total, course)) return null
  const extras = lines.slice(lines.findIndex((line) => /for foreign nationals/i.test(line)))
  const registration = amountAfter(extras, /^\*?\s*registration fee/i)
  const exam = amountAfter(extras, /^\*?\s*examination fee/i)
  const varies = lines.some((line) => /fee structure varies with speciali[sz]ation/i.test(line))
  return [
    `Semester fee: ${inr(semester)}`,
    `Total tuition fee: ${inr(total)}`,
    ...(exam ? [`Exam fee: ${inr(exam)} per semester (extra)`] : []),
    ...(registration ? [`Registration fee: ${inr(registration)} one-time (extra)`] : []),
    ...(varies ? ['This is the starting fee; some specialisations cost more'] : []),
  ]
}

function amityLines(semester: number, total: number, oneTime?: number | null): FeeLines {
  return [
    `Semester fee: ${inr(semester)}`,
    `Total course fee (paying per semester): ${inr(total)}`,
    ...(oneTime && oneTime < total ? [`Total if paid in one go: ${inr(oneTime)}`] : []),
  ]
}

/** Rupee offers the page declares for itself (schema.org), shown worldwide. */
function amityOffers(html: string, url: string, course: Course): FeeLines | null {
  const offers = [...html.matchAll(/\{[^{}]*"@type":"Offer"[^{}]*\}/g)].flatMap(([raw]) => {
    try {
      const offer = JSON.parse(raw) as Record<string, unknown>
      return offer.url === url && offer.priceCurrency === 'INR' ? [offer] : []
    } catch {
      return []
    }
  })
  const plan = (name: RegExp) => offers.filter((offer) => name.test(String(offer.name)))
  const price = (name: RegExp) => {
    const prices = new Set(plan(name).map((offer) => Number(offer.price)))
    const [only] = prices
    return prices.size === 1 && only > 0 ? only : null
  }
  const semester = price(/^per-semester/i)
  const total = plan(/^per-semester/i)
    .map((offer) => rupees(String(offer.description ?? '').match(/effective programme fee.*/i)?.[0]))
    .find(Boolean)
  if (!semester || !total || !agrees(semester, total, course)) return null
  return amityLines(semester, total, price(/^one-time/i))
}

function amityVisible(lines: string[], course: Course): FeeLines | null {
  const plan = section(lines, /^per semester fee/i, /emi/i)
  const semester = amountAfter(plan, /^per semester fee/i)
  const total = amountAfter(plan, /^effective fee/i)
  if (!semester || !total || !agrees(semester, total, course)) return null
  const oneTime = amountAfter(section(lines, /^one-time payment/i, /^annual fee/i), /^effective fee/i)
  return amityLines(semester, total, oneTime)
}

/** Fee lines on an official page, or null when it does not state them clearly. */
export function extractFeeLines(
  university: University,
  course: Course,
  html: string,
  url = '',
): FeeLines | null {
  const lines = htmlToLines(html)
  switch (university) {
    case 'Shoolini University':
      return shoolini(lines, course)
    case 'GLA University':
      return gla(lines, course)
    case 'Manipal Jaipur':
      return manipal(/total course fee/i)(lines)
    case 'Sikkim Manipal':
      return manipal(/program(?:me)? fee/i)(lines)
    case 'LPU':
      return lpu(lines)
    case 'Amrita':
      return amrita(lines, course)
    case 'Amity University':
      return amityOffers(html, url, course) ?? amityVisible(lines, course)
  }
}

// ------------------------------------------------------------
// Fetch + cache
// ------------------------------------------------------------

const cache = new Map<string, { fee: UniversityFee; expiresAt: number }>()

export function clearFeeCache(): void {
  cache.clear()
}

/** GET an official page. Every redirect hop must stay on the allowlist. */
async function fetchOfficialPage(startUrl: string): Promise<string> {
  const signal = AbortSignal.timeout(FETCH_TIMEOUT_MS)
  let url = startUrl
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    if (!isOfficialFeeUrl(url)) throw new Error('not an official fee page')
    const res = await fetch(url, {
      signal,
      redirect: 'manual',
      cache: 'no-store',
      credentials: 'omit',
      headers: {
        Accept: 'text/html',
        'Accept-Language': 'en-IN',
        'User-Agent': 'QuickEnrolCRM/1.0 (fee lookup)',
      },
    })
    const location = res.headers.get('location')
    if (res.status >= 300 && res.status < 400 && location) {
      url = new URL(location, url).href
      continue
    }
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const html = await res.text()
    if (html.length > MAX_HTML_BYTES) throw new Error('page too large')
    return html
  }
  throw new Error('too many redirects')
}

/** Current official fee for the request, or null. Never throws. */
export async function fetchUniversityFee(request: FeeRequest): Promise<UniversityFee | null> {
  const { university, course } = request
  if (HELD_BACK.has(university)) return null
  const programme = findProgramme(request)
  if (!programme) return null
  const { url, subject } = programme

  const cached = cache.get(url)
  if (cached && cached.expiresAt > Date.now()) return cached.fee

  let html: string
  try {
    html = await fetchOfficialPage(url)
  } catch (err) {
    console.warn(`[ai fees] ${university} ${course} fetch failed:`, err instanceof Error ? err.message : err)
    return null
  }

  let lines = extractFeeLines(university, course, html, url)
  let snapshotDate: string | undefined
  if (!lines && university === 'Amity University' && !/priceCurrency":"INR"/.test(html)) {
    // Page is up but priced in USD only. If it does carry rupee prices we
    // could not read, they may have changed, so the snapshot is not used.
    const snapshot = AMITY_SNAPSHOT[course]
    if (snapshot && !htmlToLines(html).some((line) => /fee/i.test(line) && rupees(line))) {
      lines = amityLines(snapshot.semester, snapshot.total, snapshot.oneTime)
      snapshotDate = SNAPSHOT_DATE
    }
  }
  if (!lines) {
    console.warn(`[ai fees] ${university} ${course}: no clear fee on the page`)
    return null
  }

  const fee: UniversityFee = {
    university,
    course,
    programme: subject ? `${course} ${subject}` : course,
    lines,
    sourceUrl: url,
    fetchedAt: new Date().toISOString(),
    ...(snapshotDate ? { snapshotDate } : {}),
  }
  console.info(`[ai fees] ${university} ${course}: official fee fetched`)
  cache.set(url, { fee, expiresAt: Date.now() + CACHE_TTL_MS })
  return fee
}

// ------------------------------------------------------------
// Prompt block
// ------------------------------------------------------------

const NO_FEE_CONTEXT =
  'Fee details: the student is asking about fees, but NO fetched fee is available for this reply. ' +
  'Do not state any fee figure, not even one from the knowledge base or earlier messages. ' +
  'If the university or course is not chosen yet, ask for the missing one. ' +
  'Otherwise say "check ചെയ്തിട്ട് reply തരാം" and continue with one qualifying question. ' +
  'A missing fee alone is not a reason to hand over.'

export function formatFeeContext(fee: UniversityFee): string {
  // The source URL stays in the structured result and out of the prompt, so
  // the model cannot repeat it to a student.
  return (
    'Fee details, fetched for this reply (these replace any other fee in the instructions, knowledge base or earlier messages).\n' +
    `University: ${fee.university}\nCourse: ${fee.programme} (online)\n` +
    `${fee.lines.map((line) => `- ${line}`).join('\n')}\n` +
    `Fetched at: ${fee.fetchedAt}${fee.snapshotDate ? `\nsnapshotDate=${fee.snapshotDate}` : ''}\n` +
    'Rules: share ONLY these figures, exactly as given, and name the university and course. ' +
    'Do not calculate, round, convert or add any other amount. ' +
    'Write a short Malayalam + English message, then ask one next step (qualification or application start). ' +
    'Never mention a portal, website, source, link, fetch time or snapshot to the student. ' +
    'If the student asks for a figure not listed, or the figures seem to conflict, say "check ചെയ്തിട്ട് reply തരാം" for that part.'
  )
}

export interface FeeReply {
  /** Fee block for `buildSystemPrompt`. */
  context: string
  /** The official fee, or null when none could be verified. */
  fee: UniversityFee | null
}

/**
 * Fee lookup for this turn, or null when the student is not asking about
 * fees. Pass the result to `guardFeeReply` too: the prompt block alone does
 * not stop a model from stating other figures. Never throws.
 */
export async function buildFeeReply(messages: ChatMessage[]): Promise<FeeReply | null> {
  try {
    if (!hasFeeIntent(messages)) return null
    const request = choseHeldBack(messages) ? null : detectFeeRequest(messages)
    const fee = request && (await fetchUniversityFee(request))
    return { context: fee ? formatFeeContext(fee) : NO_FEE_CONTEXT, fee }
  } catch (err) {
    console.error('[ai fees] lookup failed:', err)
    return { context: NO_FEE_CONTEXT, fee: null }
  }
}
