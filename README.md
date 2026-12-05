# btc-quantum-check

[![npm](https://img.shields.io/npm/v/btc-quantum-check)](https://www.npmjs.com/package/btc-quantum-check) [![test](https://github.com/4slow/btc-quantum-check/actions/workflows/test.yml/badge.svg)](https://github.com/4slow/btc-quantum-check/actions/workflows/test.yml)

Check whether a Bitcoin address has its **public key exposed on-chain**.

A quantum computer running Shor's algorithm would need an address's public key to derive its private key. Most Bitcoin address types publish only a *hash* of the key, and the key itself appears on the blockchain the first time the address spends. This tool tells you which of your addresses are in which state.

**Try it in the browser: https://4slow.github.io/btc-quantum-check/**

It needs public addresses only. **Never enter a seed phrase or private key, here or anywhere.**

## What it reports

| Result | Meaning |
|---|---|
| **Hidden** | Holds coins and has never spent. The public key is not on-chain. |
| **Exposed** | Has spent before and still holds coins (address reuse). The key is public. Move the coins to a fresh receive address. |
| **Exposed (spending now)** | The first spend is unconfirmed in the mempool, which already reveals the key. |
| **Exposed (Taproot)** | `bc1p…` addresses contain the public key itself. |
| **Empty** | Holds nothing now. Nothing to steal, whether or not the key was revealed. |
| **Never used** | No transactions at all. |

## Use it

### Web page

```
npm start
```

The hosted version is at https://4slow.github.io/btc-quantum-check/. To run it yourself, use the command above and open http://localhost:4173. The page is static (`index.html` plus `src/`) and has English and Hebrew.

### Command line

Requires Node.js 20 or newer. Nothing to install:

```
npx btc-quantum-check bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4
npx btc-quantum-check <address> <address> --json
npx btc-quantum-check <address> --lang he
npx btc-quantum-check <address> --api https://blockstream.info/api
```

### As a library

```
npm install btc-quantum-check
```

```js
import { checkAddress, checkAddresses, isExposed } from 'btc-quantum-check';

const result = await checkAddress('bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4');
// { ok: true, address, type: 'p2wpkh', status: 'empty', balanceSat: 0, txCount: 249, keyRevealed: true }

const results = await checkAddresses(myAddresses, { concurrency: 4 });
const atRisk = results.filter(isExposed);
```

| Export | What it does |
|---|---|
| `checkAddress(address, options?)` | Looks one address up and classifies it. Never throws for bad input or network errors; check `result.ok`. |
| `checkAddresses(addresses, options?)` | Same for many addresses, in input order, with a `concurrency` limit. |
| `isExposed(result)` | `true` when coins sit behind an already-visible public key. |
| `parseAddress(address)` | Offline validation (Base58Check, Bech32, Bech32m) and address type. |
| `classify(type, stats)` | The pure rule: address type plus Esplora stats in, status out. Use it if you already have the data. |
| `MESSAGES` | English and Hebrew text for each status. |

Options: `apiBase` (any Esplora-compatible API, default mempool.space) and `fetchImpl`. TypeScript types are included. Works in Node 20+ and in browsers.

## Limits you should know

- **"Hidden" is not "quantum-proof".** The key becomes visible the moment you spend, until the transaction confirms. No Bitcoin address is fully quantum-resistant until the network adopts post-quantum signatures.
- **It only sees this address's own history.** If the same key was revealed elsewhere (used in another address type, in an old pay-to-public-key output, or in a published signed message), the tool still says "Hidden". The genesis address `1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa` is an example: its key is public through the genesis block's pay-to-public-key output.
- **Script addresses** (`3…`, `bc1q…` with 62 characters) are treated like single-key addresses: revealed once spent. For multisig this is a simplification.
- **It checks addresses, not wallets.** A wallet spreads its balance over many addresses. Check each address that holds coins.
- **Mainnet only.**
- This is an educational tool, not financial or security advice.

## Privacy

Each address you check is sent to a block explorer API to fetch its transaction counts. The default is [mempool.space](https://mempool.space); the operator can see which addresses you looked up, together with your IP address. To avoid that, point `--api` at your own [Esplora](https://github.com/Blockstream/esplora) or mempool instance. Nothing is stored by the tool.

## How it decides

1. Validate the address (Base58Check, Bech32, Bech32m) and read its type.
2. Fetch `GET /address/<address>` from an Esplora-compatible API.
3. Balance = funded − spent, confirmed plus mempool.
4. Taproot with a balance is exposed. Otherwise, any spend (confirmed or pending) means the key is revealed; a balance on top of that means exposed.

The logic lives in [`src/exposure.js`](src/exposure.js) and is covered by `npm test`.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

MIT
