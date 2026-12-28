/** Small helpers that keep the step code readable. No framework, no state. */

type Attrs = Record<string, string | number | boolean | undefined>
export type Child = Node | string

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Attrs = {},
  children: readonly Child[] = [],
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag)
  for (const [name, value] of Object.entries(attrs)) {
    if (value === undefined || value === false) continue
    node.setAttribute(name, value === true ? '' : String(value))
  }
  node.append(...children)
  return node
}

export function button(id: string, label: string, primary = false, name?: string): HTMLButtonElement {
  return el(
    'button',
    { type: 'button', id, class: primary ? 'button button-primary' : 'button', 'aria-label': name },
    [label],
  )
}

/**
 * What a rendered outcome means, never what a function returned.
 *  - `good`: the protection did its job, or the person this is meant for got in
 *  - `alarm`: somebody got what they should not have, whatever the check said
 *  - `plain`: a fact with no good or bad side
 */
export type Tone = 'good' | 'alarm' | 'plain'

const PATHS: Record<string, string> = {
  open: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Zm10-3a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z',
  shut: 'M6 11V8a6 6 0 1 1 12 0v3h1v10H5V11Zm3 0h6V8a3 3 0 1 0-6 0Z',
  key: 'M8 7a5 5 0 1 0 4.6 7H15v3h3v-3h3v-4h-8.4A5 5 0 0 0 8 7Zm0 3a2 2 0 1 1 0 4 2 2 0 0 1 0-4Z',
  alert: 'M12 2 1 21h22Zm-1 7h2v6h-2Zm0 8h2v2h-2Z',
  stop: 'M8 2h8l6 6v8l-6 6H8l-6-6V8Zm-2 9v2h12v-2Z',
  tick: 'm9 16.2-3.5-3.5L4 14.2l5 5L20.5 7.7 19 6.2Z',
  note: 'M5 3h14v18H5Zm3 4v2h8V7Zm0 4v2h8v-2Zm0 4v2h5v-2Z',
}

/** Every outcome carries a shape as well as a colour and words (WCAG 1.4.1). */
export function icon(name: keyof typeof PATHS | string): SVGSVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.setAttribute('viewBox', '0 0 24 24')
  svg.setAttribute('aria-hidden', 'true')
  svg.setAttribute('class', 'icon')
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
  path.setAttribute('d', PATHS[name] ?? PATHS['note']!)
  path.setAttribute('fill-rule', 'evenodd')
  svg.append(path)
  return svg
}

/**
 * A rendered outcome. Every one this page states goes through here, so
 * e2e/verdict-scan.ts can list them from the page instead of from a file
 * somebody kept up by hand.
 */
export function verdict(id: string, tone: Tone, iconName: string, text: readonly Child[]): HTMLElement {
  return el('div', { class: 'verdict', 'data-verdict': id, 'data-result': tone }, [
    icon(iconName),
    el('p', { class: 'verdict-text' }, text),
  ])
}

/** A number the page worked out: the words a reader sees and the machine value beside them. */
export function claim(id: string, value: string, text: string): HTMLElement {
  return el('span', { class: 'claim', 'data-claim': id, 'data-value': value }, [text])
}

/** The one place each step says what just happened. Read out by screen readers. */
export function resultRegion(id: string): HTMLElement {
  return el('div', { class: 'result', id, role: 'status', 'aria-live': 'polite' })
}

export const group = (value: bigint | number): string =>
  String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ',')
