import { x25519 } from '@noble/curves/ed25519.js'

import { concat, toBytes } from './bytes.js'

/**
 * One lock, used for every locked message in this lab.
 *
 * `lockFor` makes a one-time X25519 key pair, combines it with the recipient's public key, turns the result into a
 * 32-byte key with HKDF-SHA-256, and encrypts with AES-256-GCM. X25519 comes from @noble/curves; HKDF and AES-GCM are
 * the browser's own WebCrypto. Steps 2 and 3 of the lesson both call this function. Only the recipient differs.
 *
 * This is a small teaching construction, not a messaging protocol: there is no sender authentication, no ratchet and
 * no protection if a private key leaks later.
 */
export interface KeyPair {
  privateKey: Uint8Array
  publicKey: Uint8Array
}

export interface Locked {
  oneTimePublic: Uint8Array
  nonce: Uint8Array<ArrayBuffer>
  box: Uint8Array<ArrayBuffer>
}

const LABEL = 'crypto-lab who-can-read-this v1'
export const NONCE_BYTES = 12
export const TAG_BYTES = 16

export function newKeyPair(): KeyPair {
  const privateKey = x25519.utils.randomSecretKey()
  return { privateKey, publicKey: x25519.getPublicKey(privateKey) }
}

/**
 * X25519. A public key that would give the all-zero result (RFC 7748 section 6.1) is refused by @noble/curves, which
 * throws; lock.test.ts checks that it still does.
 */
export function sharedSecret(privateKey: Uint8Array, publicKey: Uint8Array): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(x25519.getSharedSecret(privateKey, publicKey))
}

/** HKDF-SHA-256 (RFC 5869), extract then expand. */
export async function hkdf(
  input: Uint8Array<ArrayBuffer>,
  salt: Uint8Array<ArrayBuffer>,
  info: Uint8Array<ArrayBuffer>,
  length: number,
): Promise<Uint8Array<ArrayBuffer>> {
  const base = await crypto.subtle.importKey('raw', input, 'HKDF', false, ['deriveBits'])
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, base, length * 8))
}

/** The message key. Both public keys go in, so a key made for one pair of people fits no other pair. */
export function messageKey(
  secret: Uint8Array<ArrayBuffer>,
  oneTimePublic: Uint8Array,
  recipientPublic: Uint8Array,
): Promise<Uint8Array<ArrayBuffer>> {
  return hkdf(secret, new Uint8Array(0), concat(toBytes(LABEL), oneTimePublic, recipientPublic), 32)
}

const aesKey = (raw: Uint8Array<ArrayBuffer>, use: 'encrypt' | 'decrypt'): Promise<CryptoKey> =>
  crypto.subtle.importKey('raw', raw, 'AES-GCM', false, [use])

export async function seal(
  key: Uint8Array<ArrayBuffer>,
  nonce: Uint8Array<ArrayBuffer>,
  message: Uint8Array<ArrayBuffer>,
  extra: Uint8Array<ArrayBuffer>,
): Promise<Uint8Array<ArrayBuffer>> {
  const box = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce, additionalData: extra }, await aesKey(key, 'encrypt'), message)
  return new Uint8Array(box)
}

/** Null when the tag does not match. Nothing else about the attempt gets out. */
export async function open(
  key: Uint8Array<ArrayBuffer>,
  nonce: Uint8Array<ArrayBuffer>,
  box: Uint8Array<ArrayBuffer>,
  extra: Uint8Array<ArrayBuffer>,
): Promise<Uint8Array<ArrayBuffer> | null> {
  const aes = await aesKey(key, 'decrypt')
  try {
    return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: nonce, additionalData: extra }, aes, box))
  } catch {
    return null
  }
}

export async function lockFor(recipientPublic: Uint8Array, message: Uint8Array<ArrayBuffer>): Promise<Locked> {
  const oneTime = newKeyPair()
  const key = await messageKey(sharedSecret(oneTime.privateKey, recipientPublic), oneTime.publicKey, recipientPublic)
  const nonce = crypto.getRandomValues(new Uint8Array(NONCE_BYTES))
  const box = await seal(key, nonce, message, concat(oneTime.publicKey))
  return { oneTimePublic: oneTime.publicKey, nonce, box }
}

/** A real attempt with one person's own key. Null means it did not open. */
export async function openWith(keys: KeyPair, locked: Locked): Promise<Uint8Array<ArrayBuffer> | null> {
  let secret: Uint8Array<ArrayBuffer>
  try {
    secret = sharedSecret(keys.privateKey, locked.oneTimePublic)
  } catch {
    return null
  }
  const key = await messageKey(secret, locked.oneTimePublic, keys.publicKey)
  return open(key, locked.nonce, locked.box, concat(locked.oneTimePublic))
}
