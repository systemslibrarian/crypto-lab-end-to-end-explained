import { describe, expect, it, vi } from 'vitest'

import { toBytes, toHex } from '../crypto/bytes.js'
import * as lock from '../crypto/lock.js'
import { MESSAGE, send, type LockedFor } from './route.js'

/** The outcomes the brief lists, typed in from its table. */
const WHO_CAN_READ: Record<LockedFor, { wifi: boolean; company: boolean; maya: boolean }> = {
  nobody: { wifi: true, company: true, maya: true },
  company: { wifi: false, company: true, maya: true },
  maya: { wifi: false, company: false, maya: true },
}

describe('who can read', () => {
  for (const [lockedFor, expected] of Object.entries(WHO_CAN_READ) as [LockedFor, (typeof WHO_CAN_READ)[LockedFor]][]) {
    it(`locked for ${lockedFor}`, async () => {
      const trip = await send(lockedFor)
      for (const who of ['wifi', 'company', 'maya'] as const) {
        const attempt = (await trip[who].tryToRead())!
        expect(attempt.read, who).toBe(expected[who])
        if (attempt.read) expect(attempt.text).toBe('The surprise party is Friday at six.')
        else expect(attempt.scrambled).not.toContain('surprise')
      }
    })
  }
})

/** Every byte string reachable from an object, as hexadecimal. Private fields are included through belongings(). */
function everythingIn(value: unknown, seen = new Set<unknown>()): string[] {
  if (value instanceof Uint8Array) return [toHex(value)]
  if (typeof value === 'string') return [toHex(toBytes(value))]
  if (value === null || typeof value !== 'object' || seen.has(value)) return []
  seen.add(value)
  return Object.values(value).flatMap((inner) => everythingIn(inner, seen))
}

describe('company never holds it', () => {
  it('in Step 3 the company has neither the message nor Maya’s private key', async () => {
    const trip = await send('maya')
    const held = [...everythingIn(trip.company.belongings()), ...everythingIn(trip.company)].join('|')
    const mayaKeys = trip.maya.belongings()[1] as lock.KeyPair
    expect(held).not.toContain(toHex(toBytes(MESSAGE)))
    expect(held).not.toContain(toHex(mayaKeys.privateKey))
    expect(trip.company.notes[0]!.message).toBeNull()
  })

  it('the same search does find the message in Step 2, so the search works', async () => {
    const trip = await send('company')
    expect(everythingIn(trip.company.notes).join('|')).toContain(toHex(toBytes(MESSAGE)))
  })
})

describe('same lock', () => {
  it('Steps 2 and 3 differ only in the recipient, and take the same shape', async () => {
    const two = await send('company')
    const three = await send('maya')
    if (two.sent.body.kind !== 'locked' || three.sent.body.kind !== 'locked') throw new Error('both must be locked')
    expect(Object.keys(two.sent.body.locked)).toEqual(Object.keys(three.sent.body.locked))
    expect(two.sent.body.locked.box).toHaveLength(three.sent.body.locked.box.length)
    // Each opens for its own recipient's key and not for the other person in the same trip.
    const keys = (person: { belongings(): readonly unknown[] }): lock.KeyPair => person.belongings()[1] as lock.KeyPair
    expect(await lock.openWith(keys(two.company), two.sent.body.locked)).not.toBeNull()
    expect(await lock.openWith(keys(two.maya), two.sent.body.locked)).toBeNull()
    expect(await lock.openWith(keys(three.maya), three.sent.body.locked)).not.toBeNull()
    expect(await lock.openWith(keys(three.company), three.sent.body.locked)).toBeNull()
  })

  it('in Step 3 the company passes on exactly what it was given', async () => {
    const trip = await send('maya')
    expect(trip.delivered.body).toBe(trip.sent.body)
  })
})

describe('what the company still knows', () => {
  it('sender, receiver, time and length are noted however the message was locked', async () => {
    const at = new Date('2026-12-28T18:00:00Z')
    for (const lockedFor of ['nobody', 'company', 'maya'] as const) {
      const [note] = (await send(lockedFor, MESSAGE, at)).company.notes
      expect(note).toMatchObject({ from: 'You', to: 'Maya', at, length: 36 })
    }
  })

  it('the length is worked out from what arrived, for other messages too', async () => {
    for (const text of ['Hi', 'A much longer message than the one on the page, sent to check.']) {
      expect((await send('maya', text)).company.notes[0]!.length).toBe(text.length)
    }
  })
})

describe('without the browser’s encryption', () => {
  it('sending fails instead of falling back to no lock', async () => {
    vi.stubGlobal('crypto', { getRandomValues: crypto.getRandomValues.bind(crypto) })
    await expect(send('maya')).rejects.toThrow()
    vi.unstubAllGlobals()
  })
})
