# btc-quantum-check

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

Requires Node.js 20 or newer. No dependencies to install.

```
node cli.js bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4
node cli.js <address> <address> --json
node cli.js <address> --lang he
node cli.js <address> --api https://blockstream.info/api
```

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

## License

MIT
