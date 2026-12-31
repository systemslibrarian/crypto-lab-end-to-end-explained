# Who Can Read This

**End-to-end encryption · X25519 · AES-256-GCM.** One message sent three ways, and four people who try to open it.

**Live demo:** https://systemslibrarian.github.io/crypto-lab-end-to-end-explained/

---

## What It Is

A beginner lab about one question: when an app says your messages are encrypted, **who holds the key?** It needs no
background and no maths. You press buttons; nothing is typed.

Steps 2 and 3 use real encryption, and the same code: X25519 key agreement (RFC 7748), HKDF-SHA-256 (RFC 5869) and
AES-256-GCM (NIST SP 800-38D). The only difference between them is whose public key the message is locked for. Every
"Try to read it" button runs a real decryption with that person's own private key, including the ones that fail.

The security model is small. It shows who can open a message, and what a message company can still see. It has no
sign-in, no signatures, no protection for past messages if a key leaks, and no way to check that a key belongs to the right
person. **This is not production cryptography**, and the page is not a messaging app.

## Exhibits

1. **Send it with no lock.** The café Wi-Fi, the message company and Maya can all read it.
2. **Lock it for the company.** The café gets scrambled letters. The company opens the message and locks it again for Maya,
   roughly as an app does when it encrypts only as far as its own servers.
3. **Lock it for Maya.** The same lock, made for a different person. The company passes the message along and cannot open it.
4. **What the company still knows.** Its notes for all three messages, side by side: who, to whom, when, how long, and the
   text when it could read it.

Three questions, the limits, and a closed "Show the working" with the real names and values follow.

## When to Use It

- **Use it as a first lesson on encrypted messaging**, because it explains each word before using it.
- **Use it to show why "encrypted" is not a full answer**, because Step 2 is encrypted and the company reads it anyway.
- **Use it before a lab on message protocols**, because those assume you already know who the lock is for.
- **Do NOT use it to judge a real app, or to send anything private.** It tests no real app, and it is a demo without
  hardened operational controls.

## Live Demo

https://systemslibrarian.github.io/crypto-lab-end-to-end-explained/

Send the message in Steps 1 to 3, try to open it as each person, then open the company's notes. Everything runs in your
browser. Nothing is sent anywhere; the only thing stored is the fixed dark-theme setting.

## What Can Go Wrong

- **The key belongs to the wrong person.** If the company hands your app a false key for Maya, it can read everything. Real
  apps offer a way to compare keys; this lab does not have one.
- **The phone itself.** Anybody using Maya's unlocked phone can read what is on it.
- **Backups.** A copy saved somewhere else is protected only as well as that place protects it.
- **Who, when and how long.** End-to-end encryption does not hide these. Real apps often pad messages to blur the length.
- **Reusing the one-time key.** The lab makes a new one-time key pair for every message, and a test fails if it does not.

## Real-World Usage

Signal and WhatsApp encrypt messages end to end, with protocols that do far more than this page. Many other services encrypt
only between you and their servers, which is Step 2. X25519, HKDF and AES-GCM are all in everyday use, for example in TLS 1.3.

## How to Run Locally

```bash
npm install
npm run dev
```

```bash
npm run build        # checks the reading list, type-checks, builds
npm run preview      # serves dist/ on port 4759
```

## Build & Verify

```bash
npm test                 # 22 unit tests
npx playwright install chromium
npm run test:a11y        # 29 browser tests, on port 4759
npm run test:mutation    # breaks the code on purpose and checks that the named tests notice
```

The unit tests check the published examples: RFC 7748 section 6.1 (X25519), RFC 5869 Appendix A.2 (HKDF) and a NIST CAVP
AES-256-GCM vector. `src/crypto/self-check.ts` checks the lock again in the visitor's browser and switches the buttons off
if it does not work.


- **Accessibility:** axe (WCAG 2.1 A and AA), text contrast, control names and control edges, in every state the page can
  reach, at 1280, 390 and 320 pixels wide.
- **Beginner rules:** `e2e/beginner.spec.ts` tests that the first step needs only two button presses and no typing, that every
  special word is explained before it is used, that instructions stay short, and that no notation shows until the working is
  opened.
- **Mutations:** 6 breaks of the code judged by the unit tests, and 6 judged in the browser, covering 13 outcomes shown on
  the page. `mutations/EVIDENCE.md` is written by the run itself.

The deploy job runs only after every one of these except the mutation run has passed.

## Further Reading

<!-- BEGIN GENERATED FURTHER READING -->

The research papers and specifications behind this lab: where each construction comes from, the attacks and analyses that test it, and the standards it follows. Each note says what that source adds to this lab.

- **How people picture encryption (Steps 1 to 3).** Justin Wu, Daniel Zappala. When is a Tree Really a Truck? Exploring Mental Models of Encryption. Fourteenth Symposium on Usable Privacy and Security (SOUPS 2018), pp. 395–409, 2018. [official USENIX page (no DOI)](https://www.usenix.org/conference/soups2018/presentation/wu). In interviews with 19 people in the United States, most pictured encryption as a lock with one shared key, and many did not think about who else could hold it. That is why this page asks who holds the key before it says anything about how the lock works. The group was small, so read it as a source of ideas and not as a survey.
- **What people believe about message companies (Steps 2 and 3).** Ruba Abu-Salma, M. Angela Sasse, Joseph Bonneau, Anastasia Danilova, Alena Naiakshina, Matthew Smith. Obstacles to the Adoption of Secure Communication Tools. 2017 IEEE Symposium on Security and Privacy (SP), pp. 137–153, 2017. [doi:10.1109/SP.2017.65](https://doi.org/10.1109/SP.2017.65). Of 60 people interviewed, 54 thought the company that runs an app can get at every message, whichever app it is. For some apps that is wrong, and Step 3 lets you try it. The authors say explanations should start from a threat people care about, which is why this page starts with who can read the message. Few cultures were covered.
- **What helps newcomers (Steps 2 to 4).** Wei Bai, Michael Pearson, Patrick Gage Kelley, Michelle L. Mazurek. Improving Non-Experts’ Understanding of End-to-End Encryption: An Exploratory Study. 2020 IEEE European Symposium on Security and Privacy Workshops (EuroS&PW), pp. 210–219, 2020. [doi:10.1109/EuroSPW51379.2020.00036](https://doi.org/10.1109/EuroSPW51379.2020.00036). Twenty-five people tried different explanations. They found what is protected, and what is not, more useful than how it works, and some were surprised that a message company could read their messages. Steps 2 and 4 come from that. The group was small, young and well educated.
- **When the key belongs to the wrong person (What this does not promise).** Mashari Alatawi, Nitesh Saxena. SoK: An Analysis of End-to-End Encryption and Authentication Ceremonies in Secure Messaging Systems. 16th ACM Conference on Security and Privacy in Wireless and Mobile Networks (WiSec ’23), pp. 187–201, 2023. [doi:10.1145/3558482.3581773](https://doi.org/10.1145/3558482.3581773). Compares popular end-to-end encrypted apps and concludes that, until two people check each other’s keys, somebody who can swap a key could read their messages. That is the second limit listed on this page.
- **The key agreement (Show the working).** A. Langley, M. Hamburg, S. Turner. Elliptic Curves for Security. RFC 7748, RFC Editor, 2016. [doi:10.17487/RFC7748](https://doi.org/10.17487/RFC7748). Defines X25519, which Steps 2 and 3 use to make a key for one person. Section 6.1 has the example this lab is tested against.
- **Turning a shared secret into a key (Show the working).** H. Krawczyk, P. Eronen. HMAC-based Extract-and-Expand Key Derivation Function (HKDF). RFC 5869, RFC Editor, 2010. [doi:10.17487/RFC5869](https://doi.org/10.17487/RFC5869). Defines the step between the shared secret and the encryption key. Appendix A.2 is one of this lab’s tests.
- **The lock itself (Show the working).** M J Dworkin. Recommendation for Block Cipher Modes of Operation: Galois/Counter Mode (GCM) and GMAC. NIST SP 800-38D, National Institute of Standards and Technology, 2007. [doi:10.6028/NIST.SP.800-38D](https://doi.org/10.6028/NIST.SP.800-38D). Section 7.2 says that a message which fails its check gives back only a failure, never part of the text. That is why the café and the company get nothing at all in Step 3.

<!-- END GENERATED FURTHER READING -->

## Related Demos

<!-- BEGIN GENERATED RELATED DEMOS -->

- [HTTPS Padlock](https://systemslibrarian.github.io/crypto-lab-https-padlock/)
- [Agreeing in Public](https://systemslibrarian.github.io/crypto-lab-agreeing-in-public/)
- [Key Mirror](https://systemslibrarian.github.io/crypto-lab-key-mirror/)
- [X3DH Wire](https://systemslibrarian.github.io/crypto-lab-x3dh-wire/)
- [Encrochat](https://systemslibrarian.github.io/crypto-lab-encrochat/)

<!-- END GENERATED RELATED DEMOS -->

---

*One of the browser demos in the [Crypto Lab](https://crypto-lab.systemslibrarian.dev/) suite.*

*"So whether you eat or drink or whatever you do, do it all for the glory of God." — 1 Corinthians 10:31*
