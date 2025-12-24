export interface Token {
  address: string;
  symbol: string;
  name: string;
  decimals: number;
  icon?: string;
}

export interface Denomination {
  amount: bigint;
  label: string;
  token: Token;
}

export interface MixerInfo {
  address: string;
  token: Token;
  denomination: Denomination;
  depositCount: number;
  totalDeposited: bigint;
  currentRoot: string;
  yieldRate: bigint;
}

export interface Deposit {
  nullifier: bigint;
  secret: bigint;
  commitment: bigint;
  nullifierHash: bigint;
}

export interface DepositNote {
  encoded: string;
  commitment: string;
  nullifierHash: string;
  timestamp: number;
  mixerAddress: string;
  denomination: string;
  token: string;
}

export interface MerkleProof {
  pathElements: bigint[];
  pathIndices: number[];
}

export interface WithdrawalProof {
  proof: string[];
  root: string;
  nullifierHash: string;
}

export interface Chain {
  id: number;
  name: string;
  icon?: string;
  connextDomain: number;
}

export interface YieldEstimate {
  daily: bigint;
  weekly: bigint;
  monthly: bigint;
  yearly: bigint;
}

export type TransactionStatus = 'pending' | 'success' | 'error';

export interface Transaction {
  hash: string;
  type: 'deposit' | 'withdrawal';
  status: TransactionStatus;
  timestamp: number;
  amount: bigint;
  token: Token;
}
