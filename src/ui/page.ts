import { el, type Child } from './dom.js'

export interface StepMeta {
  id: string
  title: string
}

/** One numbered step. `lead` is the only instruction text, and beginner.spec.ts counts its words. */
export function step(meta: StepMeta, number: number, lead: string, body: readonly Child[]): HTMLElement {
  return el('section', { class: 'step', id: meta.id, 'aria-labelledby': `${meta.id}-title` }, [
    el('p', { class: 'eyebrow' }, [`Step ${number}`]),
    el('h2', { id: `${meta.id}-title` }, [meta.title]),
    el('p', { class: 'lead', 'data-instruction': '' }, [lead]),
    ...body,
  ])
}

export function hero(title: string, sub: string, desc: string, why: string): HTMLElement {
  return el('header', { class: 'cl-hero' }, [
    el('div', { class: 'cl-hero-main' }, [
      el('h1', { class: 'cl-hero-title' }, [title]),
      el('p', { class: 'cl-hero-sub' }, [sub]),
      el('p', { class: 'cl-hero-desc' }, [desc]),
    ]),
    el('aside', { class: 'cl-hero-why', 'aria-label': 'Why it matters' }, [
      el('span', { class: 'cl-hero-why-label' }, ['WHY IT MATTERS']),
      el('p', { class: 'cl-hero-why-text' }, [why]),
    ]),
  ])
}

/** The numbered strip under the hero: one plain in-page link for each step. */
export function exhibitStrip(steps: readonly StepMeta[]): HTMLElement {
  return el('nav', { class: 'exhibit-strip', 'aria-label': 'Exhibits' }, [
    el(
      'ol',
      { role: 'list' },
      steps.map((item, index) =>
        el('li', {}, [
          el('a', { class: 'exhibit-strip-item', href: `#${item.id}` }, [
            el('span', { class: 'exhibit-strip-num', 'aria-hidden': 'true' }, [String(index + 1).padStart(2, '0')]),
            ` ${item.title}`,
          ]),
        ]),
      ),
    ),
  ])
}

/** Marks the link of the step being read: the last one whose top has passed the top of the window. */
export function mountExhibitStrip(root: ParentNode): void {
  const links = Array.from(root.querySelectorAll<HTMLAnchorElement>('a.exhibit-strip-item[href^="#"]'))
  const update = (): void => {
    let current: HTMLAnchorElement | null = null
    for (const link of links) {
      const target = document.getElementById(link.hash.slice(1))
      if (target && target.getBoundingClientRect().top <= 24) current = link
    }
    for (const link of links) {
      if (link === current) link.setAttribute('aria-current', 'true')
      else link.removeAttribute('aria-current')
    }
  }
  window.addEventListener('scroll', update, { passive: true })
  window.addEventListener('resize', update)
  window.addEventListener('hashchange', update)
  update()
}

/** What the lesson does not promise. Always on screen, never behind a button. */
export function limits(items: readonly (readonly Child[])[]): HTMLElement {
  return el('section', { class: 'limits', id: 'limits', 'aria-labelledby': 'limits-title' }, [
    el('h2', { id: 'limits-title' }, ['What this does not promise']),
    el('ul', { role: 'list' }, items.map((item) => el('li', {}, item))),
  ])
}

export function working(body: readonly Child[]): HTMLDetailsElement {
  return el('details', { class: 'working', id: 'working' }, [
    el('summary', {}, ['Show the working, with the real names']),
    el('div', { class: 'working-body' }, body),
  ])
}

export function workingRow(label: string, value: Child): HTMLElement {
  return el('div', { class: 'working-row' }, [
    el('span', { class: 'working-label' }, [label]),
    el('code', { class: 'full-hex' }, [value]),
  ])
}

export const labLink = (id: string, text: string): HTMLAnchorElement =>
  el('a', { href: `https://systemslibrarian.github.io/crypto-lab-${id}/` }, [text])
