import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FEE_CHECK_REPLY, allowedAmounts, findAmounts, guardFeeReply } from './fee-guard'
import type { ChatMessage } from './types'
import { buildFeeReply, clearFeeCache, type Course, type UniversityFee, type University } from './university-fees'

const user = (content: string): ChatMessage => ({ role: 'user', content })
const official = (university: University, course: Course, lines: string[]): UniversityFee => ({
  university, course, programme: course, lines, sourceUrl: 'https://example.test', fetchedAt: '2026-12-26T00:00:00Z',
})
const LPU_BCA = official('LPU', 'BCA', [
  'Semester fee: ₹20,400 (includes ₹2,000 exam fee)',
  'Registration fee: ₹1,000 one-time (extra)',
])
const AMITY_MBA = official('Amity University', 'MBA', [
  'Semester fee: ₹56,300',
  'Total course fee (paying per semester): ₹2,25,000',
  'Total if paid in one go: ₹2,07,000',
])
const guard = (text: string, fee: UniversityFee | null, ask = 'fee?') =>
  guardFeeReply({ text, fee: { context: '', fee }, messages: [user(ask)] })

const fetchMock = vi.fn()
beforeEach(() => {
  clearFeeCache()
  fetchMock.mockReset()
  fetchMock.mockImplementation(async () => new Response('Forbidden', { status: 403 }))
  vi.stubGlobal('fetch', fetchMock)
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('no verified fee', () => {
  it.each([
    ['Manipal Jaipur MBA fee എത്രയാണ്?', 1],
    ['Sikkim Manipal BBA fee ethra?', 1],
    ['LPU B.Com fee?', 0],
    ['LPU or Amity BCA fee?', 0],
  ])('%s: a figure from the model is replaced', async (ask, fetches) => {
    const messages = [user(ask)]
    const fee = await buildFeeReply(messages)
    expect(fee!.fee).toBeNull()
    expect(fetchMock).toHaveBeenCalledTimes(fetches)
    expect(await guardFeeReply({ text: 'Total fee ₹1,84,000 ആണ്. Qualification?', fee, messages })).toEqual({
      text: FEE_CHECK_REPLY,
      blocked: true,
    })
  })

  it.each([
    'Total ₹ 1,84,000', 'Rs.184000 total', 'INR 1,84,000', '**₹1,84,000**', 'fee 184000 aanu', '1,84,000 aanu',
    '1.84 lakh', '1.84L', '1.84 ലക്ഷം രൂപ', '1 lakh 84 thousand', 'ഒരു ലക്ഷം രൂപ', 'അഞ്ഞൂറ് രൂപ', 'ഇരുപതിനായിരം ആകും',
    '46k per sem', '46,000/- per semester', '60000-90000 range', 'registration fee 500', 'fee 2000', '₹20.400', '20.400',
    '$1,250', '൧൮൪൦൦൦', '₹1\u200b84000', 'EMI 7500 per month',
  ])('blocks "%s"', async (text) => {
    expect((await guard(text, null)).blocked).toBe(true)
  })

  it.each([
    'Fee check ചെയ്തിട്ട് reply തരാം. Qualification എന്താണ്?',
    'MBA 2 years, 4 semesters ആണ്. Fee check ചെയ്തിട്ട് reply തരാം.',
    'Fee check ചെയ്യാം. 2026-27 batch open ആണ്.',
    'Degree-ക്ക് 50% mark ഉണ്ടോ? Fee details പിന്നെ പറയാം.',
    'Fee counsellor പറയും. Call +91 98765 43210 or 9876543210.',
    'Fee നാളെ അറിയാൻ കഴിയുമായിരിക്കും. ലക്ഷ്യം എന്താണ്?',
  ])('keeps "%s"', async (text) => {
    expect(await guard(text, null)).toEqual({ text, blocked: false })
  })
})

describe('verified fee', () => {
  it.each([
    ['LPU BCA semester fee ₹20,400 ആണ് (₹2,000 exam fee included). Registration ₹1,000.', LPU_BCA],
    ['BCA 3 years, 6 semesters. Fee Rs 20400 per sem.', LPU_BCA],
    ['Amity MBA: ₹56,300 per semester, total ₹2,25,000. One time ആണെങ്കിൽ ₹2,07,000.', AMITY_MBA],
    ['Total 2.25 lakh ആണ്', AMITY_MBA],
  ])('passes unchanged: %s', async (text, fee) => {
    expect(await guard(text, fee)).toEqual({ text, blocked: false })
  })

  it.each([
    ['Semester ₹20,400, total ₹1,22,400', LPU_BCA],
    ['₹20,400 per sem, EMI ₹3,400', LPU_BCA],
    ['Total ₹2,25,000, scholarship ₹20,000', AMITY_MBA],
    ['Amity MBA ₹56,000', AMITY_MBA],
  ])('replaces a reply with any extra figure: %s', async (text, fee) => {
    expect(await guard(text, fee)).toEqual({ text: FEE_CHECK_REPLY, blocked: true })
  })

  it('takes the allowed amounts from the fetched lines', () => {
    expect([...allowedAmounts(LPU_BCA)]).toEqual([20400, 2000, 1000])
    expect(allowedAmounts(null).size).toBe(0)
  })
})

describe('student did not ask a fee', () => {
  const noAsk = (text: string, ask: string) => guardFeeReply({ text, fee: null, messages: [user(ask)] })

  it.each([
    'LPU-ൽ 1995 മുതൽ courses ഉണ്ട്, 35000 students. Duration 3 years.',
    '₹50,000 budget-ൽ നല്ല options ഉണ്ട്. Course ഏതാണ്?',
  ])('keeps incidental numbers: %s', async (text) => {
    expect(await noAsk(text, 'LPU BCA details')).toEqual({ text, blocked: false })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('still blocks a fee the model volunteers for a blocked university', async () => {
    expect((await noAsk('MBA nalla option. Fee ₹1,84,000.', 'Manipal Jaipur MBA')).blocked).toBe(true)
  })
})

it('the fixed message holds no figure or link', () => {
  expect(FEE_CHECK_REPLY).toContain('check ചെയ്തിട്ട് reply തരാം')
  expect(findAmounts(FEE_CHECK_REPLY)).toEqual([])
  expect(FEE_CHECK_REPLY).not.toMatch(/\d|https?:/)
})
