import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseAddress, classify, checkAddress, formatBtc } from '../src/exposure.js';

// Addresses below are public test vectors (BIP-173 / BIP-350) or widely published ones.
const P2WPKH = 'bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4';
const P2WSH = 'bc1qrp33g0q5c5txsp9arysrx4k6zdkfs4nce4xj0gdcccefvpysxf3qccfmv3';
const P2TR = 'bc1p0xlxvlhemja6c4dqv22uapctqupfhlxm9h8z3k2e72q4k9hcz7vqzk5jj0';
const P2PKH = '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa';
const P2SH = '3J98t1WpEZ73CNmQviecrnyiWrnqRhWNLy';

const stats = (c = {}, m = {}) => ({
  chain_stats: { funded_txo_count: 0, funded_txo_sum: 0, spent_txo_count: 0, spent_txo_sum: 0, tx_count: 0, ...c },
  mempool_stats: { funded_txo_count: 0, funded_txo_sum: 0, spent_txo_count: 0, spent_txo_sum: 0, tx_count: 0, ...m },
});

test('parseAddress recognises each address type', async () => {
  assert.equal((await parseAddress(P2WPKH)).type, 'p2wpkh');
  assert.equal((await parseAddress(P2WSH)).type, 'p2wsh');
  assert.equal((await parseAddress(P2TR)).type, 'p2tr');
  assert.equal((await parseAddress(P2PKH)).type, 'p2pkh');
  assert.equal((await parseAddress(P2SH)).type, 'p2sh');
});

test('parseAddress trims and lowercases uppercase bech32', async () => {
  const r = await parseAddress(`  ${P2WPKH.toUpperCase()}\n`);
  assert.equal(r.ok, true);
  assert.equal(r.address, P2WPKH);
});

test('parseAddress rejects typos, mixed case and other networks', async () => {
  const typo = P2WPKH.slice(0, -1) + (P2WPKH.endsWith('4') ? '5' : '4');
  assert.equal((await parseAddress(typo)).error, 'invalid_checksum');
  assert.equal((await parseAddress('bc1Qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4')).error, 'invalid_checksum');
  assert.equal((await parseAddress('1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNb')).error, 'invalid_checksum');
  assert.equal((await parseAddress('tb1qw508d6qejxtdg4y5r3zarvary0c5xw7kxpjzsx')).error, 'unsupported');
  assert.equal((await parseAddress('')).error, 'empty');
  // v1 address encoded with the old bech32 checksum must be rejected (BIP-350)
  assert.equal((await parseAddress('bc1p0xlxvlhemja6c4dqv22uapctqupfhlxm9h8z3k2e72q4k9hcz7vqh2y7hd')).ok, false);
});

test('classify: never used', () => {
  assert.deepEqual(classify('p2wpkh', stats()), { status: 'unused', balanceSat: 0, txCount: 0, keyRevealed: false });
});

test('classify: received only -> hidden', () => {
  const r = classify('p2wpkh', stats({ funded_txo_count: 1, funded_txo_sum: 250000, tx_count: 1 }));
  assert.equal(r.status, 'hidden');
  assert.equal(r.balanceSat, 250000);
  assert.equal(r.keyRevealed, false);
});

test('classify: fully spent -> empty, key was revealed', () => {
  const r = classify('p2wpkh', stats({ funded_txo_count: 1, funded_txo_sum: 500000, spent_txo_count: 1, spent_txo_sum: 500000, tx_count: 2 }));
  assert.equal(r.status, 'empty');
  assert.equal(r.keyRevealed, true);
});

test('classify: spent before and still holds coins -> exposed_reused', () => {
  const r = classify('p2pkh', stats({ funded_txo_count: 2, funded_txo_sum: 3000, spent_txo_count: 1, spent_txo_sum: 1000, tx_count: 3 }));
  assert.equal(r.status, 'exposed_reused');
  assert.equal(r.balanceSat, 2000);
});

test('classify: first spend still unconfirmed -> exposed_pending', () => {
  const r = classify('p2wpkh',
    stats({ funded_txo_count: 2, funded_txo_sum: 3000, tx_count: 2 }, { spent_txo_count: 1, spent_txo_sum: 1000, tx_count: 1 }));
  assert.equal(r.status, 'exposed_pending');
  assert.equal(r.balanceSat, 2000);
});

test('classify: taproot with coins is exposed even if never spent', () => {
  const r = classify('p2tr', stats({ funded_txo_count: 1, funded_txo_sum: 5000, tx_count: 1 }));
  assert.equal(r.status, 'exposed_taproot');
  assert.equal(r.keyRevealed, true);
});

test('classify: unconfirmed incoming payment counts toward the balance', () => {
  const r = classify('p2wpkh', stats({}, { funded_txo_count: 1, funded_txo_sum: 900, tx_count: 1 }));
  assert.equal(r.status, 'hidden');
  assert.equal(r.balanceSat, 900);
});

test('classify tolerates missing stats', () => {
  assert.equal(classify('p2wpkh', {}).status, 'unused');
  assert.equal(classify('p2wpkh', undefined).status, 'unused');
});

test('checkAddress calls the API and merges the result', async () => {
  let called;
  const fetchImpl = async (url) => {
    called = url;
    return { ok: true, json: async () => stats({ funded_txo_count: 1, funded_txo_sum: 1234, tx_count: 1 }) };
  };
  const r = await checkAddress(P2WPKH, { apiBase: 'https://example.invalid/api/', fetchImpl });
  assert.equal(called, `https://example.invalid/api/address/${P2WPKH}`);
  assert.equal(r.ok, true);
  assert.equal(r.status, 'hidden');
  assert.equal(r.type, 'p2wpkh');
});

test('checkAddress does not call the API for an invalid address', async () => {
  let calls = 0;
  const r = await checkAddress('not-an-address', { fetchImpl: async () => { calls++; } });
  assert.equal(r.ok, false);
  assert.equal(calls, 0);
});

test('checkAddress reports API and network failures', async () => {
  const http = await checkAddress(P2WPKH, { fetchImpl: async () => ({ ok: false, status: 503 }) });
  assert.equal(http.error, 'api_error');
  const net = await checkAddress(P2WPKH, { fetchImpl: async () => { throw new Error('offline'); } });
  assert.equal(net.error, 'network_error');
});

test('formatBtc', () => {
  assert.equal(formatBtc(250000), '0.00250000');
  assert.equal(formatBtc(150000000), '1.50000000');
  assert.equal(formatBtc(0), '0.00000000');
});

test('checkAddresses keeps input order, dedupes lookups and limits concurrency', async () => {
  const { checkAddresses } = await import('../index.js');
  let calls = 0, active = 0, peak = 0;
  const fetchImpl = async (url) => {
    calls++; active++; peak = Math.max(peak, active);
    await new Promise((r) => setTimeout(r, 5));
    active--;
    const funded = url.endsWith(P2TR) ? 5000 : 0;
    return { ok: true, json: async () => stats(funded ? { funded_txo_count: 1, funded_txo_sum: funded, tx_count: 1 } : {}) };
  };
  const results = await checkAddresses([P2WPKH, 'bad', P2TR, P2WPKH, P2PKH, P2SH, P2WSH], { fetchImpl, concurrency: 2 });
  assert.deepEqual(results.map((r) => r.ok ? r.status : r.error),
    ['unused', 'unsupported', 'exposed_taproot', 'unused', 'unused', 'unused', 'unused']);
  assert.equal(calls, 5);
  assert.ok(peak <= 2, `peak concurrency was ${peak}`);
  assert.deepEqual(await checkAddresses([], { fetchImpl }), []);
});

test('isExposed', async () => {
  const { isExposed } = await import('../index.js');
  assert.equal(isExposed({ ok: true, status: 'exposed_reused' }), true);
  assert.equal(isExposed({ ok: true, status: 'exposed_taproot' }), true);
  assert.equal(isExposed({ ok: true, status: 'hidden' }), false);
  assert.equal(isExposed({ ok: false, error: 'api_error' }), false);
  assert.equal(isExposed(undefined), false);
});

test('index.d.ts declares every runtime export', async () => {
  const { readFile } = await import('node:fs/promises');
  const dts = await readFile(new URL('../index.d.ts', import.meta.url), 'utf8');
  for (const name of Object.keys(await import('../index.js'))) {
    assert.match(dts, new RegExp(`export (declare )?(function|const) ${name}\\b`), `${name} missing from index.d.ts`);
  }
});
