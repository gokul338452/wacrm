import type { ChatMessage } from './types'
import {
  asksFee,
  choseHeldBack,
  detectFeeRequest,
  fetchUniversityFee,
  mentionsHeldBack,
  type FeeReply,
  type UniversityFee,
} from './university-fees'

// ============================================================
// Last check on a generated reply: no fee figure reaches a student unless it
// was fetched from the official page for this conversation.
//
// The prompt already forbids other figures, but a model can ignore a prompt.
// This runs in code after generation, in every reply path. When in doubt it
// replaces the whole reply and a person takes over.
// ============================================================

export const FEE_CHECK_REPLY =
  'Fee details check ചെയ്തിട്ട് reply തരാം. Our counsellor will share the correct fee with you.'

export interface Amount {
  /** Rupees, or null when it cannot be read ("ഒരു ലക്ഷം", "$1,250"). */
  value: number | null
  /** Written as money, or right next to a fee word. */
  isFee: boolean
}

const SCALES: [RegExp, number][] = [
  [/^(?:lakhs?|lacs?|lakshams?|l\b|ലക്ഷം|ലക്ഷത്ത)/i, 100_000],
  [/^(?:thousands?|a?ayiram|k\b|ആയിരം|ആയിരത്ത)/i, 1_000],
  [/^(?:crores?|cr\b|കോടി)/i, 10_000_000],
]
const RUPEE_BEFORE = /(?:₹|\brs\.?|\binr|\brupees?)[\s:*_~-]*$/i
const RUPEE_AFTER = /^[\s*_]*(?:\/-|rupees?\b|roopa|rupa\b|rs\b|inr\b|₹|രൂപ)/i
const FOREIGN_BEFORE = /(?:\$|€|£|\busd|\beur)[\s:*_~-]*$/i
const FOREIGN_AFTER = /^[\s*_]*(?:usd\b|dollars?\b|\$|€)/i
const PERCENT_AFTER = /^\s*(?:%|percent|ശതമാനം)/i
const FEE_NEARBY = /\bregistration\b/i

/** Amounts spelled out in words, checked after the digits are taken out. */
const WORD_AMOUNT =
  /\b(?:lakhs?|lacs?|laksham|thousand|a?ayiram|crores?|rupees|roopa)\b|ലക്ഷം|ലക്ഷത്ത|[ആാ]യിരം|[ആാ]യിരത്ത|കോടി|രൂപ(?!പ്പ)/i

const nearFeeWord = (text: string) => asksFee(text) || FEE_NEARBY.test(text)

/** Every figure in the text that could be read as an amount of money. */
export function findAmounts(raw: string): Amount[] {
  const text = raw
    .replace(/[\u200b-\u200f\u2060\ufeff]/g, '')
    .replace(/\u00a0|\u202f|\u2009/g, ' ')
    .replace(/[൦-൯]/g, (d) => String(d.charCodeAt(0) - 0x0d66))
    // Phone numbers: ten digits together, or grouped after +91.
    .replace(/(?:\+91[\s-]?[6-9]\d{4}[\s-]?\d{5}|(?<![\d,.])(?:91)?[6-9]\d{9})(?![\d,])/g, ' ')

  const amounts: Amount[] = []
  let rest = ''
  let last = 0
  for (const match of text.matchAll(/\d[\d,]*(?:\.\d+)?/g)) {
    const start = match.index
    const token = match[0].replace(/,+$/, '')
    let end = start + token.length
    const before = text.slice(Math.max(last, start - 30), start)
    const after = text.slice(end)

    const gap = after.match(/^[\s*_+-]*/)![0].length
    const scale = SCALES.find(([re]) => re.test(after.slice(gap)))
    if (scale) end += gap + after.slice(gap).match(scale[0])![0].length

    const rupeeAfter = text.slice(end).match(RUPEE_AFTER)
    const foreign = FOREIGN_BEFORE.test(before) || FOREIGN_AFTER.test(text.slice(end))
    const money = foreign || Boolean(rupeeAfter) || RUPEE_BEFORE.test(before)
    if (rupeeAfter) end += rupeeAfter[0].length
    rest += `${text.slice(last, start)} `
    last = end

    if (!money && PERCENT_AFTER.test(after)) continue

    const value = Number(token.replace(/,/g, '')) * (scale?.[1] ?? 1)
    const near = nearFeeWord(before) || nearFeeWord(text.slice(end, end + 15))
    // "2026 batch" is a year; "fee 2000" is not.
    const year = !money && !scale && /^(?:19|20)\d\d$/.test(token) && (value >= 2015 && value <= 2035 ? true : !near)
    if (year) continue
    // "20.400" is a mistyped 20,400: money we cannot trust.
    const dotGrouped = /^\d{1,3}\.\d{3}$/.test(token)

    if (money || scale || dotGrouped || value >= 1_000 || (near && value >= 100)) {
      amounts.push({
        value: foreign || dotGrouped ? null : Math.round(value * 100) / 100,
        isFee: money || near,
      })
    }
  }
  rest += text.slice(last)
  if (WORD_AMOUNT.test(rest)) amounts.push({ value: null, isFee: nearFeeWord(rest) })
  return amounts
}

/** Figures stated by the official page, which a reply may repeat. */
export function allowedAmounts(fee: UniversityFee | null): Set<number> {
  return new Set((fee?.lines ?? []).flatMap((line) => findAmounts(line).flatMap((a) => a.value ?? [])))
}

export interface GuardedReply {
  text: string
  /** The reply was replaced; a person must take over. */
  blocked: boolean
}

/**
 * `fee` is the lookup made before generation, or null when the student did
 * not ask a fee. In that case only a reply that volunteers a fee is checked,
 * against the official page for the course being discussed.
 *
 * A held-back university (Manipal) named by the student or in the reply has
 * no allowed amounts at all, even if a fee was somehow fetched.
 */
export async function guardFeeReply(args: {
  text: string
  fee: FeeReply | null
  messages: ChatMessage[]
}): Promise<GuardedReply> {
  const { text, fee, messages } = args
  const found = findAmounts(text)

  const heldBack = mentionsHeldBack(text) || choseHeldBack(messages)

  let toCheck = found
  let verified = heldBack ? null : (fee?.fee ?? null)
  if (!fee) {
    toCheck = heldBack || asksFee(text) ? found.filter((a) => a.isFee) : []
    if (toCheck.length > 0 && !heldBack) {
      const request = detectFeeRequest(messages)
      verified = request && (await fetchUniversityFee(request))
    }
  }

  const allowed = allowedAmounts(verified)
  const blocked = toCheck.some((a) => a.value === null || !allowed.has(a.value))
  if (blocked) console.warn('[ai fees] reply held back: unverified amount')
  return blocked ? { text: FEE_CHECK_REPLY, blocked } : { text, blocked }
}
