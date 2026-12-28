# Mechanism mutations

**Written by `scripts/mutate-unit.mjs` from the run it reports. Do not edit it; run it again.**

- commit: `c5012635653ef9ab1641a1914094bb4be683e7ef`
- unmutated: 22 tests passed, bundle `14e3029f9cf8`
- restored afterwards: yes, same bundle and all tests passing

| Break this | File | Named test | Result | Bundle |
|---|---|---|---|---|
| Step 3 locks for the company instead of Maya | `src/route/route.ts` | `who can read locked for maya` | **KILLED** | `574be8d07a68` |
| the company object is also given Maya's private key | `src/route/route.ts` | `company never holds it in Step 3 the company has neither` | **KILLED** | `2949f6c00147` |
| a failed decryption returns the scrambled bytes as if they were a message | `src/crypto/lock.ts` | `changed message` | **KILLED** | `59400617f7f1` |
| the key derivation ignores the recipient's public key | `src/crypto/lock.ts` | `hkdf binding` | **KILLED** | `eb930c1241f0` |
| the note drops the receiver | `src/route/route.ts` | `sender, receiver, time and length are noted` | **KILLED** | `3e2f6e2b12fd` |
| the one-time key is reused for every message | `src/crypto/lock.ts` | `never uses the same one-time key` | **KILLED** | `9863fec1fb7b` |
