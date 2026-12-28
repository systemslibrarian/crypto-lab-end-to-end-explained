import { toBytes, toText } from '../crypto/bytes.js'
import { lockFor, newKeyPair, openWith, TAG_BYTES, type KeyPair, type Locked } from '../crypto/lock.js'

/**
 * The people a message passes, each holding only what they would really hold.
 *
 * Nothing here knows which step of the lesson is running. Who can read a message comes out of whether a real
 * decryption works, never out of a step number or a name.
 */
export type Body = { kind: 'plain'; bytes: Uint8Array<ArrayBuffer> } | { kind: 'locked'; locked: Locked }

/** What travels. The names on the outside are needed to deliver it, so everyone on the route can see them. */
export interface Envelope {
  from: string
  to: string
  body: Body
}

export type Attempt = { read: true; text: string } | { read: false; scrambled: string }

/** What somebody without the right key is looking at: the real scrambled bytes, as ordinary characters. */
export function scrambledText(locked: Locked): string {
  return btoa(String.fromCharCode(...locked.box))
}

export class Person {
  readonly name: string
  readonly publicKey: Uint8Array
  readonly #keys: KeyPair
  #holding: Envelope | null = null

  constructor(name: string) {
    this.name = name
    this.#keys = newKeyPair()
    this.publicKey = this.#keys.publicKey
  }

  receive(envelope: Envelope): void {
    this.#holding = envelope
  }

  /** Everything this person could hand over if asked. Used by the tests that check what the company never has. */
  belongings(): readonly unknown[] {
    return [this.name, this.#keys, this.#holding]
  }

  protected async open(body: Body): Promise<Uint8Array<ArrayBuffer> | null> {
    return body.kind === 'plain' ? body.bytes : openWith(this.#keys, body.locked)
  }

  async tryToRead(): Promise<Attempt | null> {
    if (!this.#holding) return null
    const { body } = this.#holding
    const bytes = await this.open(body)
    if (bytes) return { read: true, text: toText(bytes) }
    return { read: false, scrambled: body.kind === 'locked' ? scrambledText(body.locked) : '' }
  }
}

export interface Note {
  from: string
  to: string
  at: Date
  /** Worked out from the size of what arrived. */
  length: number
  /** The message itself, if the company could open it. */
  message: string | null
}

/** Runs the app and passes messages along. Holds its own key and everybody's public one. */
export class Company extends Person {
  readonly notes: Note[] = []

  /** Takes in a message, notes it, and returns what goes on to the other person. */
  async passOn(envelope: Envelope, recipientPublic: Uint8Array, at: Date): Promise<Envelope> {
    this.receive(envelope)
    const { body } = envelope
    const opened = await this.open(body)
    this.notes.push({
      from: envelope.from,
      to: envelope.to,
      at,
      length: body.kind === 'plain' ? body.bytes.length : body.locked.box.length - TAG_BYTES,
      message: opened ? toText(opened) : null,
    })
    // It could open it, so it locks it again for the second half of the trip. If it could not, it passes it on as it is.
    if (body.kind === 'locked' && opened) {
      return { ...envelope, body: { kind: 'locked', locked: await lockFor(recipientPublic, opened) } }
    }
    return envelope
  }
}

export const MESSAGE = 'The surprise party is Friday at six.'

export type LockedFor = 'nobody' | 'company' | 'maya'

export interface Trip {
  lockedFor: LockedFor
  wifi: Person
  company: Company
  maya: Person
  /** What left your phone. The café Wi-Fi sees exactly this. */
  sent: Envelope
  delivered: Envelope
}

/** Sends one message. The two locked cases call the same `lockFor`; the recipient is the only difference. */
export async function send(lockedFor: LockedFor, text = MESSAGE, at = new Date()): Promise<Trip> {
  const wifi = new Person('The café Wi-Fi')
  const company = new Company('The message company')
  const maya = new Person('Maya')
  const recipient = { nobody: null, company: company.publicKey, maya: maya.publicKey }[lockedFor]
  const bytes = toBytes(text)
  const body: Body = recipient ? { kind: 'locked', locked: await lockFor(recipient, bytes) } : { kind: 'plain', bytes }
  const sent: Envelope = { from: 'You', to: 'Maya', body }
  wifi.receive(sent)
  const delivered = await company.passOn(sent, maya.publicKey, at)
  maya.receive(delivered)
  return { lockedFor, wifi, company, maya, sent, delivered }
}
