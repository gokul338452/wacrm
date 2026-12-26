import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ generateReply: vi.fn(), fetch: vi.fn() }))
vi.mock('@/lib/auth/account', () => ({
  requireRole: async () => ({ supabase: {}, accountId: 'acct-1', userId: 'user-1' }),
  toErrorResponse: (err: unknown) => {
    throw err
  },
}))
vi.mock('@/lib/ai/config', () => ({ loadAiConfig: async () => ({ systemPrompt: null }) }))
vi.mock('@/lib/ai/knowledge', () => ({ retrieveKnowledge: async () => [] }))
vi.mock('@/lib/ai/generate', () => ({ generateReply: h.generateReply }))

import { FEE_CHECK_REPLY } from '@/lib/ai/fee-guard'
import { clearFeeCache } from '@/lib/ai/university-fees'
import { POST } from './route'

const ask = async (content: string) => {
  const res = await POST(
    new Request('http://localhost/api/ai/playground', {
      method: 'POST',
      body: JSON.stringify({ messages: [{ role: 'user', content }] }),
    }),
  )
  return res.json()
}

beforeEach(() => {
  clearFeeCache()
  h.fetch.mockReset()
  vi.stubGlobal('fetch', h.fetch)
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

describe('POST /api/ai/playground fee guard', () => {
  it.each(['Manipal Jaipur MBA fee എത്രയാണ്?', 'Sikkim Manipal MBA fee എത്രയാണ്?'])(
    '%s: holds back the figure when the official page is blocked',
    async (question) => {
      h.fetch.mockResolvedValue(new Response('Forbidden', { status: 403 }))
      h.generateReply.mockResolvedValue({ text: 'Total fee ₹1,84,000 ആണ്.', handoff: false })
      expect(await ask(question)).toEqual({ reply: FEE_CHECK_REPLY, handoff: true })
    },
  )

  // Live regression: the page is blocked for some servers but answered Vercel,
  // so the fee was fetched, counted as verified and passed.
  it.each([
    ['Manipal Jaipur MBA fee എത്രയാണ്?', 'Manipal Jaipur online MBA-യുടെ total course fee ₹1,84,000 ആണ്.', '<p>Total course fee</p><p>INR 1,84,000</p>'],
    ['Sikkim Manipal MBA fee എത്രയാണ്?', 'Sikkim Manipal MBA fee ₹1,20,000 ആണ്.', '<p>Programme fee</p><p>INR 1,20,000</p>'],
  ])('%s: holds back the figure even when the page answers', async (question, reply, page) => {
    h.fetch.mockResolvedValue(new Response(page))
    h.generateReply.mockResolvedValue({ text: reply, handoff: false })
    const result = await ask(question)
    expect(result).toEqual({ reply: FEE_CHECK_REPLY, handoff: true })
    expect(result.reply).not.toMatch(/\d/)
    expect(h.fetch).not.toHaveBeenCalled()
  })

  it('passes the fetched LPU fee unchanged', async () => {
    h.fetch.mockResolvedValue(new Response('<p>Applicable Fee: Rs. 20,400 per sem</p>'))
    h.generateReply.mockResolvedValue({ text: 'Semester fee ₹20,400 ആണ്.', handoff: false })
    expect(await ask('LPU BCA fee?')).toEqual({ reply: 'Semester fee ₹20,400 ആണ്.', handoff: false })
  })
})
