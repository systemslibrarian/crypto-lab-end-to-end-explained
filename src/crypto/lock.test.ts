import { describe, expect, it } from 'vitest'

import { concat, fromHex, toBytes, toHex, toText } from './bytes.js'
import { hkdf, lockFor, messageKey, newKeyPair, open, openWith, seal, sharedSecret } from './lock.js'

/** Every expected value here is copied from the publication named beside it. None is computed by this lab. */

describe('x25519 kat: RFC 7748 section 6.1', () => {
  const alicePrivate = '77076d0a7318a57d3c16c17251b26645df4c2f87ebc0992ab177fba51db92c2a'
  const alicePublic = '8520f0098930a754748b7ddcb43ef75a0dbf3a0d26381af4eba4a98eaa9b4e6a'
  const bobPrivate = '5dab087e624a8a4b79e17f8b83800ee66f3bb1292618b6fd1c2f8b27ff88e0eb'
  const bobPublic = 'de9edb7d7b7dc1b4d35b61c2ece435373f8343c85b78674dadfc7e146f882b4f'
  const shared = '4a5d9d5ba4ce2de1728e3bf480350f25e07e21c947d19e3376f09b3c1e161742'

  it('both sides reach the published shared secret', () => {
    expect(toHex(sharedSecret(fromHex(alicePrivate), fromHex(bobPublic)))).toBe(shared)
    expect(toHex(sharedSecret(fromHex(bobPrivate), fromHex(alicePublic)))).toBe(shared)
  })

  it('refuses a public key that would give the all-zero secret', () => {
    expect(() => sharedSecret(fromHex(alicePrivate), new Uint8Array(32))).toThrow()
  })
})

describe('hkdf kat: RFC 5869 appendix A.2, 82 bytes out, longer than one hash block', () => {
  it('gives the published output', async () => {
    const run = (from: number, to: number): Uint8Array<ArrayBuffer> => Uint8Array.from({ length: to - from + 1 }, (_, i) => from + i)
    const out = await hkdf(run(0x00, 0x4f), run(0x60, 0xaf), run(0xb0, 0xff), 82)
    expect(toHex(out)).toBe(
      'b11e398dc80327a1c8e7f78c596a49344f012eda2d4efad8a050cc4c19afa97c59045a99cac7827271cb41c65e590e09' +
        'da3275600c2f09b8367793a9aca3db71cc30c58179ec3e87c14c01d5c1f3434f1d87',
    )
  })
})

describe('aes-gcm kat: NIST CAVP gcmEncryptExtIV256.rsp, 51-byte message, 20 bytes of extra data', () => {
  // [Keylen = 256] [IVlen = 96] [PTlen = 408] [AADlen = 160] [Taglen = 128], Count = 0. CAVS 14.0, 2012-08-31.
  // Four AES blocks long, so a counter that does not move on would be caught.
  const key = fromHex('24501ad384e473963d476edcfe08205237acfd49b5b8f33857f8114e863fec7f')
  const nonce = fromHex('9ff18563b978ec281b3f2794')
  const message = fromHex('27f348f9cdc0c5bd5e66b1ccb63ad920ff2219d14e8d631b3872265cf117ee86757accb158bd9abb3868fdc0d0b074b5f01b2c')
  const extra = fromHex('adb5ec720ccf9898500028bf34afccbcaca126ef')
  const box =
    'eb7cb754c824e8d96f7c6d9b76c7d26fb874ffbf1d65c6f64a698d839b0b06145dae82057ad55994cf59ad7f67c0fa5e85fab8' +
    'bc95c532fecc594c36d1550286a7a3f0'

  it('seals to the published ciphertext and tag, and opens again', async () => {
    expect(toHex(await seal(key, nonce, message, extra))).toBe(box)
    expect(toHex((await open(key, nonce, fromHex(box), extra))!)).toBe(toHex(message))
  })
})

describe('the lock', () => {
  const message = toBytes('Meet by the old oak at nine, and bring the map with you.')

  it('opens for the person it was made for', async () => {
    const maya = newKeyPair()
    expect(toText((await openWith(maya, await lockFor(maya.publicKey, message)))!)).toBe(toText(message))
  })

  it('opens for nobody else', async () => {
    const maya = newKeyPair()
    const locked = await lockFor(maya.publicKey, message)
    for (let i = 0; i < 20; i += 1) expect(await openWith(newKeyPair(), locked)).toBeNull()
  })

  it('changed message: one altered byte anywhere in the box and it does not open', async () => {
    const maya = newKeyPair()
    const locked = await lockFor(maya.publicKey, message)
    for (const at of [0, 20, locked.box.length - 1]) {
      const box = locked.box.slice()
      box[at]! ^= 1
      expect(await openWith(maya, { ...locked, box })).toBeNull()
    }
  })

  it('changed one-time key: one altered byte and it does not open', async () => {
    const maya = newKeyPair()
    const locked = await lockFor(maya.publicKey, message)
    const oneTimePublic = locked.oneTimePublic.slice()
    oneTimePublic[3]! ^= 1
    expect(await openWith(maya, { ...locked, oneTimePublic })).toBeNull()
    expect(await openWith(maya, { ...locked, oneTimePublic: new Uint8Array(32) })).toBeNull()
  })

  it('hkdf binding: changing either public key changes the message key', async () => {
    const secret = concat(new Uint8Array(32).fill(7))
    const one = new Uint8Array(32).fill(1)
    const two = new Uint8Array(32).fill(2)
    const three = new Uint8Array(32).fill(3)
    const base = toHex(await messageKey(secret, one, two))
    expect(toHex(await messageKey(secret, three, two))).not.toBe(base)
    expect(toHex(await messageKey(secret, one, three))).not.toBe(base)
    expect(base).toHaveLength(64)
  })

  it('never uses the same one-time key or nonce twice', async () => {
    const maya = newKeyPair()
    const seen = new Set<string>()
    for (let i = 0; i < 50; i += 1) {
      const locked = await lockFor(maya.publicKey, message)
      seen.add(toHex(locked.oneTimePublic)).add(toHex(locked.nonce))
    }
    expect(seen.size).toBe(100)
  })
})
