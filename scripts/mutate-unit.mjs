#!/usr/bin/env node
// Judges the mutations in mutations/unit-mutations.json: the ones the brief lists, each of which breaks the
// MECHANISM behind an outcome, not the outcome on screen (e2e/verdict-mutations.json covers those).
//
// For each: the unmutated suite passes first; the anchor occurs exactly once and the file changes; the build
// succeeds and the bundle hash moves; then the NAMED test must fail. Everything happens in an isolated copy of HEAD,
// and mutations/UNIT-EVIDENCE.md is written from the run, never typed.
import { execFileSync, execSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url)).replace(/\/$/, '')
const list = JSON.parse(readFileSync(join(root, 'mutations/unit-mutations.json'), 'utf8'))
// The records these two scripts write are not source, so one script's record must not stop the other.
const EVIDENCE = ['mutations/UNIT-EVIDENCE.md', 'mutations/EVIDENCE.md', 'mutations/evidence.json']
const git = (...args) => execFileSync('git', ['-C', root, ...args], { encoding: 'utf8' }).trim()
if (git('status', '--porcelain', '--untracked-files=no', '--', '.', ...EVIDENCE.map((file) => `:!${file}`))) {
  console.error('Refusing to run: commit first. The isolated tree is archived from HEAD.')
  process.exit(2)
}
const sha = git('rev-parse', 'HEAD')
const tree = mkdtempSync(join(tmpdir(), 'end-to-end-explained-unit-'))
execSync(`git -C ${root} archive HEAD | tar -x -C ${tree}`)
symlinkSync(join(root, 'node_modules'), join(tree, 'node_modules'))

const run = (command) => {
  try {
    return { ok: true, out: execSync(command, { cwd: tree, stdio: 'pipe', encoding: 'utf8', env: { ...process.env, CI: '1', NO_COLOR: '1' } }) }
  } catch (error) {
    return { ok: false, out: `${error.stdout ?? ''}${error.stderr ?? ''}` }
  }
}
const hash = () => {
  const h = createHash('sha256')
  const dir = join(tree, 'dist/assets')
  for (const file of readdirSync(dir).sort()) h.update(file).update(readFileSync(join(dir, file)))
  return h.digest('hex').slice(0, 12)
}
const suite = () => {
  const file = join(tree, 'unit-report.json')
  rmSync(file, { force: true })
  const { ok } = run(`npx vitest run --reporter=json --outputFile=${file}`)
  // Deleted first and read after, so a run that never started cannot be read as the one before it.
  const report = JSON.parse(readFileSync(file, 'utf8'))
  const tests = report.testResults.flatMap((file) => file.assertionResults)
  return { ok, passed: tests.filter((t) => t.status === 'passed').length, failed: tests.filter((t) => t.status === 'failed').map((t) => t.fullName) }
}

if (!run('npm run build').ok) throw new Error('the unmutated build fails')
const clean = hash()
const baseline = suite()
if (!baseline.ok || baseline.passed === 0) throw new Error(`the unmutated suite does not pass: ${baseline.failed}`)
console.log(`baseline: ${baseline.passed} tests passed, bundle ${clean}`)

const rows = []
for (const entry of list) {
  const path = join(tree, entry.file)
  const before = readFileSync(path, 'utf8')
  let verdict
  let moved = ''
  if (before.split(entry.find).length !== 2) verdict = 'ANCHOR NOT UNIQUE'
  else if (before.replace(entry.find, entry.replace) === before) verdict = 'NO CHANGE'
  else {
    writeFileSync(path, before.replace(entry.find, () => entry.replace))
    if (!run('npm run build').ok) verdict = 'DOES NOT BUILD'
    else {
      moved = hash()
      const { failed } = suite()
      verdict = moved === clean ? 'BUNDLE UNCHANGED' : failed.some((name) => name.includes(entry.test)) ? 'KILLED' : `SURVIVED (${failed.join('; ') || 'nothing failed'})`
    }
    writeFileSync(path, before)
  }
  rows.push({ ...entry, verdict, moved })
  console.log(`${entry.break.padEnd(72)} ${verdict}`)
}
const restored = run('npm run build').ok && hash() === clean && suite().ok
rmSync(tree, { recursive: true, force: true })
writeFileSync(
  join(root, 'mutations/UNIT-EVIDENCE.md'),
  `# Mechanism mutations

**Written by \`scripts/mutate-unit.mjs\` from the run it reports. Do not edit it; run it again.**

- commit: \`${sha}\`
- unmutated: ${baseline.passed} tests passed, bundle \`${clean}\`
- restored afterwards: ${restored ? 'yes, same bundle and all tests passing' : 'NO'}

| Break this | File | Named test | Result | Bundle |
|---|---|---|---|---|
${rows.map((r) => `| ${r.break} | \`${r.file}\` | \`${r.test}\` | **${r.verdict}** | \`${r.moved}\` |`).join('\n')}
`,
)
const bad = rows.filter((r) => r.verdict !== 'KILLED')
console.log(`${rows.length - bad.length}/${rows.length} killed; restored: ${restored}`)
process.exit(bad.length || !restored ? 1 : 0)
