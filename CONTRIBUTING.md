# Contributing

Thanks for looking. This is a small project and small pull requests are welcome.

## Setup

You need Node.js 20 or newer. There is nothing to install.

```
npm test        # run the unit tests (no network access)
npm start       # serve the web page at http://localhost:4173
node cli.js <address>
```

## Ground rules

- **No dependencies.** The library, CLI and page run on plain Node and plain browsers. A pull request that adds a package needs a strong reason.
- **Tests never touch the network.** Pass a fake `fetchImpl`, as the existing tests do.
- **No real personal addresses or amounts** in code, tests, issues or screenshots. Use the BIP-173 / BIP-350 test vectors already in `test/exposure.test.js`, and round numbers.
- **Never ask users for a seed phrase, private key or xpub**, in any feature.
- Wording matters. The tool must not tell anyone their coins are "safe" or "quantum-proof". "Hidden" means only that the public key is not visible on-chain yet.

## Ideas that would help

- More languages in `src/messages.js` and the page.
- Testnet and signet addresses.
- A fallback to a second block explorer when the first one fails.
- Better handling of multisig script addresses, where several keys are revealed at once.
- Detecting keys revealed outside the address's own history, for example pay-to-public-key outputs.

## Changing the classification rules

The rules live in `classify()` in `src/exposure.js`. If you change them, explain in the pull request which on-chain situation the old rule got wrong, and add a test for it.
