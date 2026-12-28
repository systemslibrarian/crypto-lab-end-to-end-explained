import { afterEach, describe, expect, it, vi } from 'vitest'

import { lockWorks } from './self-check.js'

afterEach(() => vi.unstubAllGlobals())

describe('lock check', () => {
  it('passes in a browser that can do the real thing', async () => {
    expect(await lockWorks()).toBe(true)
  })

  it('fails when the browser has no WebCrypto', async () => {
    vi.stubGlobal('crypto', { getRandomValues: crypto.getRandomValues.bind(crypto) })
    expect(await lockWorks()).toBe(false)
  })
})
