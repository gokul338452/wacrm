import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ChatMessage } from './types'
import {
  FEE_PAGES,
  buildFeeReply,
  clearFeeCache,
  detectFeeRequest,
  extractFeeLines,
  fetchUniversityFee,
  hasFeeIntent,
  isOfficialFeeUrl,
} from './university-fees'

const user = (content: string): ChatMessage => ({ role: 'user', content })
const bot = (content: string): ChatMessage => ({ role: 'assistant', content })

// Trimmed from the live official pages, 2026-12-26.
const LPU_BCA = `<div>₹ Fee</div><div>₹ 20,400 / Sem.</div>
  <p>Actual Fee: <s>Rs. 25,000</s></p><p>Applicable Fee: <b>Rs. 20,400</b> per sem</p>
  <p>The fee indicated above includes an examination fee of ₹ 2000 per semester and excludes the initial non-refundable registration fee of ₹ 1000 .</p>`

const AMITY_URL = FEE_PAGES['Amity University'].MBA!.url
const offer = (name: string, price: number, description: string) =>
  `{"url":"${AMITY_URL}","name":"${name}","@type":"Offer","price":${price},"description":"${description}","priceCurrency":"INR"}`
const AMITY_MBA = `<script type="application/ld+json">[${[
  offer('One-time payment', 207000, 'Full programme fee; effective fee Rs. 2,07,000.'),
  offer('Per-semester payment plan', 56300, 'Paid each semester at Rs. 56,300; effective programme fee Rs. 2,25,000.'),
]}]</script><h2>Fee Structure</h2><p>$1250</p>`
const AMITY_MBA_VISIBLE = `<p>One-Time Payment</p><p>₹2,07,000 ₹2,25,000</p><p>Effective fee of Rs. 2,07,000</p>
  <p>Annual Fee</p><p>₹1,06,880 ₹1,12,500</p><p>Effective fee of Rs. 2,13,750</p>
  <p>Per Semester Fee</p><p>₹56,300<!-- --> </p><p>Self Pay Benefits</p><p>Effective fee of Rs. 2,25,000</p>
  <p>24 Months No-Cost EMI</p><p>₹8,906/month</p>`
const AMITY_LINES = [
  'Semester fee: ₹56,300',
  'Total course fee (paying per semester): ₹2,25,000',
  'Total if paid in one go: ₹2,07,000',
]

const SHOOLINI_BCA = `<h2>BCA Program Fee- Structure</h2><p>Application Fee: ₹500*</p>
  <p>Pay After Placement BCA</p><p>Regular Fee</p><p>₹1,35,000</p><p>Fee After Scholarship:</p><p>₹115,000</p>
  <p>Fee per semester</p><p>₹16,292</p><p>Fee Payable before Placement:</p><p>₹97,750</p><p>Pay After Placement:</p><p>₹17,250</p>
  <p>Standard BCA</p><p>Regular Fee</p><p>₹1,35,000</p><p>Fee After Scholarship:</p><p>₹96,000</p>
  <p>Fee per semester</p><p>₹16,000</p><p>Pay After Placement:</p><p>N/A</p>
  <h2>International BCA Program Fee Structure</h2><p>Fee After Scholarship:</p><p>$1,500</p>`

const GLA_BCA = `<p>Semester Fee</p><p>Registration Fee (One-Time) ₹ 500</p><p>Alumni Fee (One-Time) ₹ 1,800</p>
  <p>Tuition Fee ₹ 14,750</p><p>Exam Fee (Per Sem) ₹ 1 ,500</p><p>Annual Fee</p><p>Tuition Fee* ₹ 29,500</p>
  <p>Total Program Fee</p><p>Tuition Fee** ₹ 88,500</p><p>Exam Fee ₹ 9,000</p><p>* A benefit of ₹ 1000</p>`

const AMRITA_MBA = `<p>For Indian Students :</p><p>Rs. 7792</p><p>per month*</p><p>Rs. 44,000</p><p>Semester Fee</p>
  <p>Rs. 1,76,000</p><p>Total Tuition Fee</p><p>For Foreign Nationals :</p><p>Rs. 53,000</p><p>Semester Fee</p>
  <p>Rs. 2,12,000</p><p>Total Tuition Fee</p><p>* Registration fee -Rs. 700</p><p>* Examination Fee -Rs. 2750 Per Semester</p>
  <p>ranges from ₹1,76,000 to ₹260,000 (fee structure varies with Specialisations )</p>`

const fetchMock = vi.fn()
const page = (html: string) => new Response(html, { status: 200 })

beforeEach(() => {
  clearFeeCache()
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('isOfficialFeeUrl', () => {
  it('accepts every mapped page', () => {
    for (const pages of Object.values(FEE_PAGES)) {
      for (const { url } of Object.values(pages)) expect(isOfficialFeeUrl(url), url).toBe(true)
    }
  })

  it.each([
    'https://test.lpuonline.com/online-mba-course',
    'https://testing.lpuonline.com/',
    'https://beta-fe.amityonline.com/',
    'https://staging.glaonline.com/',
    'https://www.collegevidya.com/lpu-online-mba',
    'https://www.lpuonline.com.evil.com/',
    'https://www.lpuonline.com@evil.com/',
    'https://www.lpuonline.com:8443/',
    'http://www.lpuonline.com/',
    'not a url',
  ])('rejects %s', (url) => expect(isOfficialFeeUrl(url)).toBe(false))
})

describe('detectFeeRequest', () => {
  it.each([
    ['LPU BCA fee ethra?', 'LPU', 'BCA'],
    ['LPUyude BCAkku fees?', 'LPU', 'BCA'],
    ['Manipal Jaipur M.Com fees', 'Manipal Jaipur', 'M.Com'],
    ['sikkim manipal b com fee', 'Sikkim Manipal', 'B.Com'],
    ['GLA master of business administration fee', 'GLA University', 'MBA'],
    ['Amrita MCA-യുടെ ഫീസ്', 'Amrita', 'MCA'],
    ['LPU BA fee', 'LPU', 'BA'],
    ['MBA in data science at amity fees', 'Amity University', 'MBA'],
  ])('%s', (text, university, course) => {
    expect(detectFeeRequest([user(text)])).toMatchObject({ university, course })
  })

  it('takes the newest choice and fills the rest from recent turns', () => {
    const chat = [user('LPU BCA'), bot('Qualification?'), user('Plus two'), user('Amity fee?')]
    expect(detectFeeRequest(chat)).toMatchObject({ university: 'Amity University', course: 'BCA' })
  })

  it('does not guess between two universities, or from "Manipal" alone', () => {
    expect(detectFeeRequest([user('LPU BCA'), user('LPU or Amity fee?')])).toBeNull()
    expect(detectFeeRequest([user('Manipal BCA fee')])).toBeNull()
  })

  it('does not read a student called Amrita as the university', () => {
    const chat = [bot('Name ഒന്ന് പറയാമോ?'), user('Amrita'), bot('Amrita, check ചെയ്തിട്ട് reply തരാം.'), user('BCA fee?')]
    expect(detectFeeRequest(chat)).toBeNull()
  })

  it('still reads a choice when the assistant asked for the course name', () => {
    expect(detectFeeRequest([bot('course name പറയൂ'), user('Amity BCA')])).toMatchObject({ course: 'BCA' })
  })
})

describe('hasFeeIntent', () => {
  it('spots fee questions and answers to a pending one', () => {
    expect(hasFeeIntent([user('fees?')])).toBe(true)
    expect(hasFeeIntent([user('ഫീസ് എത്ര?')])).toBe(true)
    expect(hasFeeIntent([user('fee?'), bot('ഏത് university?'), user('LPU')])).toBe(true)
    expect(hasFeeIntent([user('LPU BCA fee?'), bot('₹20,400'), user('total?')])).toBe(true)
  })

  it('ignores other messages', () => {
    expect(hasFeeIntent([user('I need feedback on LPU BCA')])).toBe(false)
    expect(hasFeeIntent([bot('Fee details?'), user('LPU BCA')])).toBe(false)
  })
})

describe('extractFeeLines', () => {
  it('reads LPU BCA', () => {
    expect(extractFeeLines('LPU', 'BCA', LPU_BCA)).toEqual([
      'Semester fee: ₹20,400 (includes ₹2,000 exam fee)',
      'Registration fee: ₹1,000 one-time (extra)',
    ])
  })

  it('reads Amity MBA rupees from the declared offers or the visible plan', () => {
    expect(extractFeeLines('Amity University', 'MBA', AMITY_MBA, AMITY_URL)).toEqual(AMITY_LINES)
    expect(extractFeeLines('Amity University', 'MBA', AMITY_MBA_VISIBLE, AMITY_URL)).toEqual(AMITY_LINES)
  })

  it('reads the standard Shoolini plan, not pay-after-placement or USD', () => {
    expect(extractFeeLines('Shoolini University', 'BCA', SHOOLINI_BCA)).toEqual([
      'Semester fee: ₹16,000',
      'Total course fee after scholarship: ₹96,000',
      'Application fee: ₹500',
    ])
  })

  it('reads GLA', () => {
    expect(extractFeeLines('GLA University', 'BCA', GLA_BCA)).toEqual([
      'Semester tuition fee: ₹14,750',
      'Total tuition fee: ₹88,500',
      'Exam fee: ₹1,500 per semester (extra)',
      'Registration fee: ₹500 one-time (extra)',
      'Alumni fee: ₹1,800 one-time (extra)',
    ])
  })

  it('reads the Amrita Indian block and notes varying specialisations', () => {
    expect(extractFeeLines('Amrita', 'MBA', AMRITA_MBA)).toEqual([
      'Semester fee: ₹44,000',
      'Total tuition fee: ₹1,76,000',
      'Exam fee: ₹2,750 per semester (extra)',
      'Registration fee: ₹700 one-time (extra)',
      'This is the starting fee; some specialisations cost more',
    ])
  })

  it('reads the first Manipal rupee total, not USD or EMI', () => {
    const html = '<p>Total Course Fee</p><p>USD 2,500</p><p>INR 1,75,000</p><p>EMI INR 7,000</p>'
    expect(extractFeeLines('Manipal Jaipur', 'MBA', html)).toEqual(['Total course fee: ₹1,75,000'])
  })

  it('returns null when figures conflict or are missing', () => {
    expect(extractFeeLines('GLA University', 'BCA', GLA_BCA.replace('88,500', '1,20,000'))).toBeNull()
    expect(extractFeeLines('LPU', 'BCA', `${LPU_BCA}<p>Applicable Fee: Rs. 30,000 per sem</p>`)).toBeNull()
    expect(extractFeeLines('LPU', 'BCA', '<p>Coming soon</p>')).toBeNull()
  })
})

describe('fetchUniversityFee', () => {
  const LPU_REQUEST = { university: 'LPU', course: 'BCA' } as const
  const AMITY_REQUEST = { university: 'Amity University', course: 'MBA' } as const

  it('returns the official fee and caches it for 6 hours', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    fetchMock.mockImplementation(async () => page(LPU_BCA))
    const fee = await fetchUniversityFee(LPU_REQUEST)
    expect(fee).toMatchObject({ programme: 'BCA', sourceUrl: FEE_PAGES.LPU.BCA!.url })
    expect(fee!.snapshotDate).toBeUndefined()
    await fetchUniversityFee(LPU_REQUEST)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    vi.setSystemTime(Date.now() + 6 * 60 * 60 * 1000 + 1)
    await fetchUniversityFee(LPU_REQUEST)
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('never fetches an unmapped course or subject', async () => {
    expect(await fetchUniversityFee({ university: 'LPU', course: 'B.Com' })).toBeNull()
    expect(await fetchUniversityFee({ university: 'LPU', course: 'MA', subject: 'other' })).toBeNull()
    expect(await fetchUniversityFee({ university: 'Shoolini University', course: 'M.Sc', subject: 'Mathematics' })).toBeNull()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('returns null on a network error, a blocked page or a page without fees', async () => {
    fetchMock.mockRejectedValueOnce(new Error('timeout'))
    expect(await fetchUniversityFee(LPU_REQUEST)).toBeNull()
    fetchMock.mockResolvedValueOnce(new Response('Forbidden', { status: 403 }))
    expect(await fetchUniversityFee(LPU_REQUEST)).toBeNull()
    fetchMock.mockResolvedValueOnce(page('<p>Maintenance</p>'))
    expect(await fetchUniversityFee(LPU_REQUEST)).toBeNull()
  })

  it('does not follow a redirect off the allowlist', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(null, { status: 302, headers: { location: 'https://test.lpuonline.com/x' } }),
    )
    expect(await fetchUniversityFee(LPU_REQUEST)).toBeNull()
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('uses the dated Amity snapshot only for a page priced in USD', async () => {
    fetchMock.mockResolvedValueOnce(page('<h2>Fee Structure</h2><p>Per Semester Fee</p><p>$1250</p>'))
    expect(await fetchUniversityFee(AMITY_REQUEST)).toMatchObject({ snapshotDate: '2026-12-26', lines: AMITY_LINES })
    clearFeeCache()
    fetchMock.mockResolvedValueOnce(page('<p>Per Semester Fee ₹60,000</p>'))
    expect(await fetchUniversityFee(AMITY_REQUEST)).toBeNull()
    fetchMock.mockResolvedValueOnce(new Response('', { status: 500 }))
    expect(await fetchUniversityFee(AMITY_REQUEST)).toBeNull()
  })
})

describe('buildFeeReply', () => {
  it('gives the figures without any link', async () => {
    fetchMock.mockResolvedValue(page(LPU_BCA))
    const text = (await buildFeeReply([user('LPU BCA fee?')]))!.context
    expect(text).toContain('Semester fee: ₹20,400')
    expect(text).not.toMatch(/https?:|lpuonline/)
  })

  it('forbids figures when there is no fetched fee', async () => {
    fetchMock.mockRejectedValue(new Error('down'))
    for (const text of ['LPU BCA fee?', 'LPU B.Com fee?', 'fee?']) {
      const reply = (await buildFeeReply([user(text)]))!
      expect(reply.fee).toBeNull()
      expect(reply.context).toContain('NO fetched fee')
    }
  })

  it('stays out of the way when no fee is asked', async () => {
    expect(await buildFeeReply([user('LPU BCA duration?')])).toBeNull()
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
