import { buildPoseidon } from 'circomlibjs';

const FIELD_SIZE = BigInt('21888242871839275222246405745257275088548364400416034343698204186575808495617');

let poseidonInstance: any = null;

async function getPoseidon() {
  if (!poseidonInstance) {
    poseidonInstance = await buildPoseidon();
  }
  return poseidonInstance;
}

export function randomBigInt(bits: number = 256): bigint {
  const bytes = new Uint8Array(bits / 8);
  crypto.getRandomValues(bytes);
  let hex = '';
  for (const byte of bytes) {
    hex += byte.toString(16).padStart(2, '0');
  }
  return BigInt('0x' + hex) % FIELD_SIZE;
}

export async function poseidonHash(inputs: bigint[]): Promise<bigint> {
  const poseidon = await getPoseidon();
  const hash = poseidon(inputs.map(i => poseidon.F.e(i)));
  return BigInt(poseidon.F.toString(hash));
}

export interface Deposit {
  nullifier: bigint;
  secret: bigint;
  commitment: bigint;
  nullifierHash: bigint;
}

export async function createDeposit(): Promise<Deposit> {
  const nullifier = randomBigInt();
  const secret = randomBigInt();

  const commitment = await poseidonHash([nullifier, secret]);
  const nullifierHash = await poseidonHash([nullifier]);

  return {
    nullifier,
    secret,
    commitment,
    nullifierHash
  };
}

export function encodeDepositNote(deposit: Deposit, mixerAddress: string, denomination: string, tokenSymbol: string): string {
  const data = {
    n: deposit.nullifier.toString(16).padStart(64, '0'),
    s: deposit.secret.toString(16).padStart(64, '0'),
    m: mixerAddress,
    d: denomination,
    t: tokenSymbol,
    ts: Date.now()
  };
  return btoa(JSON.stringify(data));
}

export async function decodeDepositNote(note: string): Promise<{
  deposit: Deposit;
  mixerAddress: string;
  denomination: string;
  tokenSymbol: string;
  timestamp: number;
}> {
  const data = JSON.parse(atob(note));
  const nullifier = BigInt('0x' + data.n);
  const secret = BigInt('0x' + data.s);

  const commitment = await poseidonHash([nullifier, secret]);
  const nullifierHash = await poseidonHash([nullifier]);

  return {
    deposit: {
      nullifier,
      secret,
      commitment,
      nullifierHash
    },
    mixerAddress: data.m,
    denomination: data.d,
    tokenSymbol: data.t,
    timestamp: data.ts
  };
}

export function commitmentToHex(commitment: bigint): string {
  return '0x' + commitment.toString(16).padStart(64, '0');
}

export function hexToCommitment(hex: string): bigint {
  return BigInt(hex);
}

export function shortenAddress(address: string, chars: number = 4): string {
  return `${address.slice(0, chars + 2)}...${address.slice(-chars)}`;
}

export function formatAmount(amount: bigint, decimals: number): string {
  const divisor = BigInt(10 ** decimals);
  const integerPart = amount / divisor;
  const fractionalPart = amount % divisor;

  if (fractionalPart === BigInt(0)) {
    return integerPart.toString();
  }

  const fractionalStr = fractionalPart.toString().padStart(decimals, '0');
  const trimmed = fractionalStr.replace(/0+$/, '');

  return `${integerPart}.${trimmed}`;
}

export function parseAmount(amount: string, decimals: number): bigint {
  const parts = amount.split('.');
  const integerPart = BigInt(parts[0] || '0');

  let fractionalPart = BigInt(0);
  if (parts[1]) {
    const padded = parts[1].padEnd(decimals, '0').slice(0, decimals);
    fractionalPart = BigInt(padded);
  }

  return integerPart * BigInt(10 ** decimals) + fractionalPart;
}
