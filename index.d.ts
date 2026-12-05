export type AddressType = 'p2pkh' | 'p2sh' | 'p2wpkh' | 'p2wsh' | 'p2tr' | 'witness_unknown';

export type ExposureStatus =
  | 'unused'
  | 'empty'
  | 'hidden'
  | 'exposed_reused'
  | 'exposed_pending'
  | 'exposed_taproot'
  | 'unknown_type';

export type AddressError = 'empty' | 'invalid_checksum' | 'unsupported' | 'api_error' | 'network_error';

export interface ParsedAddress {
  ok: true;
  /** Normalised address (bech32 is lowercased). */
  address: string;
  type: AddressType;
}

export interface FailedResult {
  ok: false;
  address: string;
  error: AddressError;
  detail?: string;
}

export interface Classification {
  status: ExposureStatus;
  /** Confirmed plus unconfirmed balance, in satoshis. */
  balanceSat: number;
  txCount: number;
  /** Whether the public key is visible on-chain or in the mempool. */
  keyRevealed: boolean;
}

export interface ExposureResult extends ParsedAddress, Classification {}

/** The `chain_stats` / `mempool_stats` object of an Esplora address response. */
export interface TxoStats {
  funded_txo_count?: number;
  funded_txo_sum?: number;
  spent_txo_count?: number;
  spent_txo_sum?: number;
  tx_count?: number;
}

export interface AddressStats {
  chain_stats?: TxoStats;
  mempool_stats?: TxoStats;
}

export interface CheckOptions {
  /** Esplora-compatible API base. Defaults to mempool.space. */
  apiBase?: string;
  fetchImpl?: typeof fetch;
}

export const DEFAULT_API: string;

/** Validate a mainnet address offline and report its type. */
export function parseAddress(raw: string): Promise<ParsedAddress | FailedResult>;

/** Classify from an address type and Esplora stats. No network access. */
export function classify(type: AddressType, stats: AddressStats | undefined): Classification;

/** Look an address up and classify it. Never throws for bad input or network errors. */
export function checkAddress(raw: string, options?: CheckOptions): Promise<ExposureResult | FailedResult>;

/** Check several addresses; results are in input order. */
export function checkAddresses(
  addresses: Iterable<string>,
  options?: CheckOptions & { concurrency?: number },
): Promise<Array<ExposureResult | FailedResult>>;

/** True when coins sit behind a public key that is already visible. */
export function isExposed(result: ExposureResult | FailedResult | null | undefined): boolean;

export function formatBtc(sat: number): string;

export const MESSAGES: Record<'en' | 'he', {
  status: Record<ExposureStatus, [title: string, text: string]>;
  error: Record<AddressError, string>;
  type: Record<AddressType, string>;
  keyWasRevealed: string;
  balance: string;
  transactions: string;
}>;
