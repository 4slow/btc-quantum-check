#!/usr/bin/env node
import { checkAddress, formatBtc, DEFAULT_API } from './src/exposure.js';
import { MESSAGES, EXPOSED } from './src/messages.js';

const HELP = `btc-quantum-check - is the public key of a Bitcoin address exposed on-chain?

Usage:
  node cli.js <address> [address ...] [options]

Options:
  --api <url>   Esplora-compatible API base (default: ${DEFAULT_API})
  --lang <en|he>
  --json        Machine-readable output
  -h, --help

Only public addresses are ever needed. Never enter a seed phrase or private key.`;

const args = process.argv.slice(2);
const addresses = [];
let apiBase = DEFAULT_API, lang = 'en', json = false;

for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === '-h' || a === '--help') { console.log(HELP); process.exit(0); }
  else if (a === '--json') json = true;
  else if (a === '--api' || a === '--lang') {
    const value = args[++i];
    if (!value) { console.error(`${a} needs a value`); process.exit(1); }
    if (a === '--api') apiBase = value; else lang = value;
  }
  else if (a.startsWith('-')) { console.error(`Unknown option: ${a}`); process.exit(1); }
  else addresses.push(a);
}

if (addresses.length === 0) { console.log(HELP); process.exit(1); }
const t = MESSAGES[lang];
if (!t) { console.error(`Unknown language: ${lang}`); process.exit(1); }

const results = [];
for (const address of addresses) results.push(await checkAddress(address, { apiBase }));

if (json) {
  console.log(JSON.stringify(results, null, 2));
} else {
  for (const r of results) {
    console.log(`\n${r.address}`);
    if (!r.ok) {
      console.log(`  ! ${t.error[r.error] ?? r.error}${r.detail ? ` (${r.detail})` : ''}`);
      continue;
    }
    const [title, text] = t.status[r.status];
    const mark = EXPOSED.has(r.status) ? '[!!]' : r.status === 'hidden' ? '[ok]' : '[--]';
    console.log(`  ${mark} ${title} - ${t.type[r.type]}`);
    console.log(`  ${text}`);
    if (r.status === 'empty' && r.keyRevealed) console.log(`  ${t.keyWasRevealed}`);
    console.log(`  ${t.balance}: ${formatBtc(r.balanceSat)} BTC   ${t.transactions}: ${r.txCount}`);
  }
  console.log('');
}

process.exitCode = results.some((r) => !r.ok) ? 1 : 0;
