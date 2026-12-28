import { fromHex, toBytes, toHex, toText } from './bytes.js'
import { lockFor, newKeyPair, openWith, sharedSecret } from './lock.js'

/** RFC 7748 section 6.1: Alice's private key, Bob's public key, and the secret they share. */
export const RFC7748 = {
  alicePrivate: '77076d0a7318a57d3c16c17251b26645df4c2f87ebc0992ab177fba51db92c2a',
  alicePublic: '8520f0098930a754748b7ddcb43ef75a0dbf3a0d26381af4eba4a98eaa9b4e6a',
  bobPrivate: '5dab087e624a8a4b79e17f8b83800ee66f3bb1292618b6fd1c2f8b27ff88e0eb',
  bobPublic: 'de9edb7d7b7dc1b4d35b61c2ece435373f8343c85b78674dadfc7e146f882b4f',
  shared: '4a5d9d5ba4ce2de1728e3bf480350f25e07e21c947d19e3376f09b3c1e161742',
}

/**
 * Can this browser really do the encryption? Checked once at load, against the published example and with one real
 * message. If it cannot, the lesson is switched off with a plain sentence. It never pretends.
 */
export async function lockWorks(): Promise<boolean> {
  try {
    const secret = sharedSecret(fromHex(RFC7748.alicePrivate), fromHex(RFC7748.bobPublic))
    if (toHex(secret) !== RFC7748.shared) return false
    const keys = newKeyPair()
    const opened = await openWith(keys, await lockFor(keys.publicKey, toBytes('check')))
    return opened !== null && toText(opened) === 'check'
  } catch {
    return false
  }
}
