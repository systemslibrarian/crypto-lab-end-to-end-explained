import { button, el } from './dom.js'

/** An optional guess before the answer. Nothing is scored and nothing is kept. */
export function predict(id: string, question: string, options: readonly string[]): HTMLElement {
  const said = el('p', { class: 'said', id: `${id}-said`, role: 'status', 'aria-live': 'polite' })
  const buttons = options.map((option, index) => {
    const node = button(`${id}-${index}`, option)
    node.classList.add('button-quiet')
    node.setAttribute('aria-pressed', 'false')
    node.addEventListener('click', () => {
      for (const other of buttons) other.setAttribute('aria-pressed', String(other === node))
      said.textContent = `Your guess: ${option}. Now find out.`
    })
    return node
  })
  return el('div', { class: 'predict', role: 'group', 'aria-labelledby': `${id}-question` }, [
    el('p', { class: 'predict-question', id: `${id}-question` }, [question]),
    el('div', { class: 'controls' }, buttons),
    said,
  ])
}

export interface Question {
  ask: string
  options: readonly string[]
  /** Index of the right option. */
  answer: number
  because: string
}

/** Three questions, each about something the reader just did. No score, no storage. */
export function quiz(questions: readonly Question[]): HTMLElement {
  return el('section', { class: 'quiz', id: 'quiz', 'aria-labelledby': 'quiz-title' }, [
    el('h2', { id: 'quiz-title' }, ['Three quick questions']),
    ...questions.map((question, number) => {
      const id = `quiz-${number + 1}`
      const reply = el('p', { class: 'quiz-reply', id: `${id}-reply`, role: 'status', 'aria-live': 'polite' })
      const buttons = question.options.map((option, index) => {
        const node = button(`${id}-${index}`, option)
        node.classList.add('button-quiet')
        node.setAttribute('aria-pressed', 'false')
        node.addEventListener('click', () => {
          for (const other of buttons) other.setAttribute('aria-pressed', String(other === node))
          reply.textContent = `${index === question.answer ? 'Yes.' : 'Not quite.'} ${question.because}`
        })
        return node
      })
      return el('div', { class: 'quiz-item', role: 'group', 'aria-labelledby': `${id}-ask` }, [
        el('p', { class: 'quiz-ask', id: `${id}-ask` }, [`${number + 1}. ${question.ask}`]),
        el('div', { class: 'controls' }, buttons),
        reply,
      ])
    }),
  ])
}
