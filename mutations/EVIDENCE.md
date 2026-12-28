# Mutation evidence

**Written by `scripts/mutate.mjs run`, from the run it reports. Do not hand-edit it —
re-run instead.** A sentence describing a mutation cannot be replayed, and a paragraph
describing a run is the author's side of the claim rather than the run's.

- commit: `76a2417cff9610b82b0723fa14784a2977a79358`
- ran at: 2026-12-28T19:20:06.019Z
- suite: `npx playwright test e2e/verdicts.spec.ts e2e/claims.spec.ts e2e/verdict-coverage.spec.ts --reporter=list --retries=0`
- unmutated baseline: 16 tests passed

| mutation | file | verdict | markers killed | bundle |
|---|---|---|---|---|
| `locks-for-the-company-in-step-3` | `src/route/route.ts` | **KILLED** | s3-company, still-knows | `14e3029f9cf8` -> `574be8d07a68` -> `14e3029f9cf8` |
| `plain-messages-do-not-open` | `src/route/route.ts` | **KILLED** | s1-wifi, s1-company, s1-maya | `14e3029f9cf8` -> `829fb6f121ce` -> `14e3029f9cf8` |
| `opens-with-a-stranger-s-key` | `src/route/route.ts` | **KILLED** | s2-company, s2-maya, s3-maya | `14e3029f9cf8` -> `7fdd0fd5d264` -> `14e3029f9cf8` |
| `failed-tag-check-ignored` | `src/crypto/lock.ts` | **KILLED** | s2-wifi, s3-wifi | `14e3029f9cf8` -> `59400617f7f1` -> `14e3029f9cf8` |
| `length-counts-the-tag` | `src/route/route.ts` | **KILLED** | note-length-2, note-length-3 | `14e3029f9cf8` -> `7410142dda0a` -> `14e3029f9cf8` |
| `plain-length-off-by-one` | `src/route/route.ts` | **KILLED** | note-length-1 | `14e3029f9cf8` -> `1d80a23cf52d` -> `14e3029f9cf8` |

6/6 mutations killed, covering 13 marker assertions.

The bundle column is rule 3: the built hash had to MOVE for the mutated code to have
reached the browser, and had to come back for the tree to be restored. The enforcement
that a recorded kill actually ran is `e2e/global-teardown.ts`, not this file.
