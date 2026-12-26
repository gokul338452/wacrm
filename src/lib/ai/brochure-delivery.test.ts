import { describe, expect, it, vi } from 'vitest'
import { BROCHURE_CATALOG, findBrochure, type BrochureEntry } from '@/lib/drafts/brochure-catalog'
import type { ChatMessage } from './types'

const download = vi.hoisted(() => vi.fn())
vi.mock('./admin-client', () => ({ supabaseAdmin: () => ({ storage: { from: () => ({ download }) } }) }))

import {
  buildBrochureDocumentPayload,
  buildBrochureReply,
  hasBrochureIntent,
  prepareBrochure,
  removeLinks,
  resolveBrochure,
  type BrochureMatch,
} from './brochure-delivery'

const user = (content: string): ChatMessage => ({ role: 'user', content })
const matched = (text: string): BrochureMatch | null => {
  const result = resolveBrochure([user(text)])
  return result?.status === 'matched' ? result.match : null
}
const PDF = new TextEncoder().encode('%PDF-1.7 test')

describe('hasBrochureIntent', () => {
  it('spots brochure and details requests, not fee questions', () => {
    expect(hasBrochureIntent([user('LPU BCA brochure undo?')])).toBe(true)
    expect(hasBrochureIntent([user('course details please')])).toBe(true)
    expect(hasBrochureIntent([user('fee details?')])).toBe(false)
    expect(hasBrochureIntent([user('LPU BCA')])).toBe(false)
  })
})

describe('resolveBrochure', () => {
  it.each([
    ['LPU BCA brochure', 'LPU BCA Brochure.pdf'],
    ['LPU MBA in finance brochure', 'LPU MBA Finance Brochure.pdf'],
    ['GLA B.Com (Hons) pdf', 'GLA University BCom Hons Brochure.pdf'],
    ['Manipal Jaipur MSc maths brochure', 'Manipal Jaipur MSc Mathematics Brochure.pdf'],
    ['LPU master of business administration, more information and brochure', 'LPU MBA Brochure.pdf'],
  ])('%s', (text, filename) => expect(matched(text)?.filename).toBe(filename))

  it.each([
    'Amrita BCA brochure', // needs verification
    'Shoolini BBA brochure', // needs verification
    'LPU BCA program guide pdf', // needs verification
    'LPU B.Com brochure', // not in the catalog
    'Shoolini MBA finance brochure', // only the plain MBA exists
    'LPU MBA agriculture brochure', // no such specialisation
    'Amity MBA brochure', // only "MBA General": not exact
  ])('hands over: %s', (text) => {
    expect(resolveBrochure([user(text)])).toEqual({ status: 'handoff' })
  })

  it('waits until one university and course are chosen', () => {
    expect(resolveBrochure([user('brochure please')])).toBeNull()
    expect(resolveBrochure([user('LPU or Amity BCA brochure')])).toBeNull()
  })

  it('never returns a wrong or unverified file for any catalog course', () => {
    for (const [university, entries] of Object.entries(BROCHURE_CATALOG) as [string, readonly BrochureEntry[]][]) {
      for (const entry of entries) {
        const match = matched(`${university} ${entry.course} brochure`)
        if (match) expect(match.file).toBe(entry.file)
        if (entry.needsVerification) expect(match).toBeNull()
        if (match) expect(findBrochure(university, match.course)).toBe(entry.file)
      }
    }
  })
})

describe('document dry run', () => {
  const match = matched('LPU BCA brochure')!

  it('prepares the PDF bytes and a document message with no link', async () => {
    const pdf = await prepareBrochure(match, async () => PDF)
    expect(pdf).toMatchObject({ filename: 'LPU BCA Brochure.pdf', mimeType: 'application/pdf', bytes: PDF })
    const payload = buildBrochureDocumentPayload({ to: '910000000000', mediaId: '123', filename: pdf!.filename })
    expect(payload.type).toBe('document')
    expect(payload.document).toEqual({ id: '123', filename: 'LPU BCA Brochure.pdf' })
    expect(JSON.stringify(payload)).not.toMatch(/https?:|drive|"link"/i)
  })

  it('refuses a link in place of the media id', () => {
    expect(() =>
      buildBrochureDocumentPayload({ to: '91', mediaId: 'https://drive.google.com/x', filename: 'a.pdf' }),
    ).toThrow()
  })

  it('gives nothing when storage has no such file, or it is not a PDF', async () => {
    download.mockResolvedValue({ data: null, error: { message: 'Bucket not found' } })
    expect(await prepareBrochure(match)).toBeNull()
    expect(download).toHaveBeenCalledWith('LPU/brochures/LPU-Online-BCA-Brochure.pdf')
    expect(await prepareBrochure(match, async () => new TextEncoder().encode('<html>'))).toBeNull()
  })
})

describe('reply text', () => {
  it('uses the approved wording and exposes no file or link', () => {
    const ok = buildBrochureReply([user('LPU BCA brochure')])!
    expect(ok.context).toContain('Brochure-ഉം details-ഉം share ചെയ്ത് തരാം')
    expect(ok.context).not.toMatch(/https?:|\.pdf/)
    const none = buildBrochureReply([user('Amrita BCA brochure')])!
    expect(none.context).toContain('check ചെയ്തിട്ട് share ചെയ്ത് തരാം')
    expect(buildBrochureReply([user('hello')])).toBeNull()
  })

  it('stays on the course the student asked about', () => {
    const { context } = buildBrochureReply([user('LPU BCA brochure')])!
    expect(context).toContain('LPU BCA')
    expect(context).toContain("about that SAME course only: the student's qualification")
    for (const ask of ['LPU BCA brochure', 'Amrita BCA brochure']) {
      expect(buildBrochureReply([user(ask)])!.context).toContain('Never ask whether the student wants to look at another course')
    }
  })

  it('strips links', () => {
    expect(removeLinks('Brochure: [here](https://drive.google.com/a) ok')).toBe('Brochure: here ok')
    expect(removeLinks('See drive.google.com/file/d/1 now')).toBe('See now')
    expect(removeLinks('B.Com fee details')).toBe('B.Com fee details')
  })
})
