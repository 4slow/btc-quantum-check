// Core logic: decide whether a Bitcoin address has its public key exposed on-chain.
// Works in Node 20+ and in browsers. No dependencies.

export const DEFAULT_API = 'https://mempool.space/api';

const BECH32_CHARSET = 'qpzry9x8gf2tvdw0s3jn54khce6mua7l';
const BECH32_GEN = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3];
const BECH32_CONST = 1;
const BECH32M_CONST = 0x2bc830a3;
const BASE58_ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';

function bech32Polymod(values) {
  let chk = 1;
  for (const v of values) {
    const top = chk >>> 25;
    chk = ((chk & 0x1ffffff) << 5) ^ v;
    for (let i = 0; i < 5; i++) if ((top >>> i) & 1) chk ^= BECH32_GEN[i];
  }
  return chk >>> 0;
}

function decodeSegwit(input) {
  if (input !== input.toLowerCase() && input !== input.toUpperCase()) return null;
  const addr = input.toLowerCase();
  if (!addr.startsWith('bc1') || addr.length < 14 || addr.length > 90) return null;
  const data = [];
  for (const ch of addr.slice(3)) {
    const v = BECH32_CHARSET.indexOf(ch);
    if (v === -1) return null;
    data.push(v);
  }
  if (data.length < 7) return null;
  // hrp "bc" expanded: high bits, separator, low bits
  const check = bech32Polymod([3, 3, 0, 2, 3, ...data]);
  const version = data[0];
  const expected = version === 0 ? BECH32_CONST : BECH32M_CONST;
  if (check !== expected || version > 16) return null;

  // Convert the 5-bit groups (without version and checksum) to bytes.
  let acc = 0, bits = 0, programLength = 0;
  for (const v of data.slice(1, -6)) {
    acc = (acc << 5) | v;
    bits += 5;
    while (bits >= 8) { bits -= 8; programLength++; acc &= (1 << bits) - 1; }
  }
  if (bits >= 5 || acc !== 0) return null;
  if (programLength < 2 || programLength > 40) return null;
  if (version === 0 && programLength !== 20 && programLength !== 32) return null;
  return { version, programLength, normalized: addr };
}

async function sha256(bytes) {
  return new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256', bytes));
}

async function decodeBase58Check(addr) {
  let n = 0n;
  for (const ch of addr) {
    const v = BASE58_ALPHABET.indexOf(ch);
    if (v === -1) return null;
    n = n * 58n + BigInt(v);
  }
  const bytes = [];
  while (n > 0n) { bytes.unshift(Number(n & 0xffn)); n >>= 8n; }
  for (const ch of addr) { if (ch === '1') bytes.unshift(0); else break; }
  if (bytes.length !== 25) return null;
  const payload = Uint8Array.from(bytes.slice(0, 21));
  const digest = await sha256(await sha256(payload));
  for (let i = 0; i < 4; i++) if (digest[i] !== bytes[21 + i]) return null;
  return { versionByte: bytes[0] };
}

/**
 * Validate a mainnet address and report its type.
 * Returns { ok: true, address, type } or { ok: false, address, error }.
 * Types: p2pkh, p2sh, p2wpkh, p2wsh, p2tr, witness_unknown.
 */
export async function parseAddress(raw) {
  const address = String(raw ?? '').trim();
  if (!address) return { ok: false, address, error: 'empty' };

  if (/^bc1/i.test(address)) {
    const seg = decodeSegwit(address);
    if (!seg) return { ok: false, address, error: 'invalid_checksum' };
    let type = 'witness_unknown';
    if (seg.version === 0) type = seg.programLength === 20 ? 'p2wpkh' : 'p2wsh';
    else if (seg.version === 1 && seg.programLength === 32) type = 'p2tr';
    return { ok: true, address: seg.normalized, type };
  }

  if (/^[13]/.test(address)) {
    const decoded = await decodeBase58Check(address);
    if (!decoded) return { ok: false, address, error: 'invalid_checksum' };
    if (decoded.versionByte === 0x00) return { ok: true, address, type: 'p2pkh' };
    if (decoded.versionByte === 0x05) return { ok: true, address, type: 'p2sh' };
    return { ok: false, address, error: 'unsupported' };
  }

  return { ok: false, address, error: 'unsupported' };
}

/**
 * Pure classification from address type + Esplora address stats.
 *
 * status:
 *   unused           never received anything
 *   empty            had activity, holds nothing now
 *   hidden           holds coins, public key never revealed on-chain
 *   exposed_reused   holds coins, and the address has spent before (key revealed)
 *   exposed_pending  holds coins, first spend is waiting in the mempool (key revealed now)
 *   exposed_taproot  holds coins in a Taproot output (key is in the address itself)
 *   unknown_type     holds coins in a witness version this tool does not understand
 */
export function classify(type, stats) {
  const chain = stats?.chain_stats ?? {};
  const mem = stats?.mempool_stats ?? {};
  const num = (v) => (Number.isFinite(v) ? v : 0);

  const balanceSat =
    num(chain.funded_txo_sum) - num(chain.spent_txo_sum) +
    num(mem.funded_txo_sum) - num(mem.spent_txo_sum);
  const txCount = num(chain.tx_count) + num(mem.tx_count);
  const spentConfirmed = num(chain.spent_txo_count) > 0;
  const spentPending = num(mem.spent_txo_count) > 0;
  const keyRevealed = type === 'p2tr' || spentConfirmed || spentPending;

  let status;
  if (txCount === 0) status = 'unused';
  else if (balanceSat <= 0) status = 'empty';
  else if (type === 'p2tr') status = 'exposed_taproot';
  else if (type === 'witness_unknown') status = 'unknown_type';
  else if (spentConfirmed) status = 'exposed_reused';
  else if (spentPending) status = 'exposed_pending';
  else status = 'hidden';

  return { status, balanceSat, txCount, keyRevealed };
}

/**
 * Look one address up on an Esplora-compatible API (mempool.space, blockstream.info,
 * or your own node) and classify it.
 */
export async function checkAddress(raw, { apiBase = DEFAULT_API, fetchImpl = globalThis.fetch } = {}) {
  const parsed = await parseAddress(raw);
  if (!parsed.ok) return parsed;

  const url = `${apiBase.replace(/\/+$/, '')}/address/${parsed.address}`;
  let stats;
  try {
    const res = await fetchImpl(url, { headers: { Accept: 'application/json' } });
    if (!res.ok) return { ok: false, address: parsed.address, error: 'api_error', detail: `HTTP ${res.status}` };
    stats = await res.json();
  } catch (err) {
    return { ok: false, address: parsed.address, error: 'network_error', detail: String(err?.message ?? err) };
  }
  return { ok: true, address: parsed.address, type: parsed.type, ...classify(parsed.type, stats) };
}

export function formatBtc(sat) {
  const sign = sat < 0 ? '-' : '';
  const abs = Math.abs(sat);
  return `${sign}${Math.floor(abs / 1e8)}.${String(abs % 1e8).padStart(8, '0')}`;
}

/**
 * Check several addresses, a few at a time. Results come back in input order.
 * Duplicates are looked up once.
 */
export async function checkAddresses(addresses, { concurrency = 4, ...options } = {}) {
  const list = [...addresses];
  const unique = [...new Set(list.map((a) => String(a ?? '').trim()))];
  const byAddress = new Map();
  let next = 0;
  const worker = async () => {
    while (next < unique.length) {
      const address = unique[next++];
      byAddress.set(address, await checkAddress(address, options));
    }
  };
  const workers = Math.max(1, Math.min(concurrency, unique.length));
  await Promise.all(Array.from({ length: workers }, worker));
  return list.map((a) => byAddress.get(String(a ?? '').trim()));
}

/** True when the result means coins sit behind a public key that is already visible. */
export function isExposed(result) {
  return Boolean(result?.ok) && ['exposed_reused', 'exposed_pending', 'exposed_taproot'].includes(result.status);
}
