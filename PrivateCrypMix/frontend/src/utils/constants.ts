import { Token, Chain } from '@/types';

// Polygon Mainnet Chain ID
export const POLYGON_CHAIN_ID = 137;

// Connext Domain IDs
export const CONNEXT_DOMAINS = {
  POLYGON: 1886350457,
  ETHEREUM: 6648936,
  ARBITRUM: 1634886255,
  OPTIMISM: 1869640809,
  BSC: 6450786,
  GNOSIS: 6778479,
} as const;

// Supported destination chains
export const SUPPORTED_CHAINS: Chain[] = [
  {
    id: 137,
    name: 'Polygon',
    connextDomain: CONNEXT_DOMAINS.POLYGON,
  },
  {
    id: 1,
    name: 'Ethereum',
    connextDomain: CONNEXT_DOMAINS.ETHEREUM,
  },
  {
    id: 42161,
    name: 'Arbitrum',
    connextDomain: CONNEXT_DOMAINS.ARBITRUM,
  },
  {
    id: 10,
    name: 'Optimism',
    connextDomain: CONNEXT_DOMAINS.OPTIMISM,
  },
];

// Polygon Mainnet Tokens
export const TOKENS: Record<string, Token> = {
  USDC: {
    address: '0x2791Bca1f2de4661ED88A30C99A7a9449Aa84174',
    symbol: 'USDC',
    name: 'USD Coin',
    decimals: 6,
  },
  USDT: {
    address: '0xc2132D05D31c914a87C6611C10748AEb04B58e8F',
    symbol: 'USDT',
    name: 'Tether USD',
    decimals: 6,
  },
  DAI: {
    address: '0x8f3Cf7ad23Cd3CaDbD9735AFf958023239c6A063',
    symbol: 'DAI',
    name: 'Dai Stablecoin',
    decimals: 18,
  },
  WETH: {
    address: '0x7ceB23fD6bC0adD59E62ac25578270cFf1b9f619',
    symbol: 'WETH',
    name: 'Wrapped Ether',
    decimals: 18,
  },
  WMATIC: {
    address: '0x0d500B1d8E8eF31E21C99d1Db9A6444d3ADf1270',
    symbol: 'WMATIC',
    name: 'Wrapped MATIC',
    decimals: 18,
  },
};

// Fixed denominations for each token
export const DENOMINATIONS: Record<string, bigint[]> = {
  USDC: [
    BigInt(100) * BigInt(10 ** 6),    // 100 USDC
    BigInt(1000) * BigInt(10 ** 6),   // 1000 USDC
    BigInt(10000) * BigInt(10 ** 6),  // 10000 USDC
  ],
  USDT: [
    BigInt(100) * BigInt(10 ** 6),    // 100 USDT
    BigInt(1000) * BigInt(10 ** 6),   // 1000 USDT
    BigInt(10000) * BigInt(10 ** 6),  // 10000 USDT
  ],
  DAI: [
    BigInt(100) * BigInt(10 ** 18),   // 100 DAI
    BigInt(1000) * BigInt(10 ** 18),  // 1000 DAI
    BigInt(10000) * BigInt(10 ** 18), // 10000 DAI
  ],
  WETH: [
    BigInt(10 ** 17),                  // 0.1 ETH
    BigInt(10 ** 18),                  // 1 ETH
    BigInt(10) * BigInt(10 ** 18),    // 10 ETH
  ],
  WMATIC: [
    BigInt(100) * BigInt(10 ** 18),   // 100 MATIC
    BigInt(1000) * BigInt(10 ** 18),  // 1000 MATIC
    BigInt(10000) * BigInt(10 ** 18), // 10000 MATIC
  ],
};

// Factory contract address (to be updated after deployment)
export const FACTORY_ADDRESS = '0x0000000000000000000000000000000000000000';

// Mixer addresses by token and denomination (to be updated after deployment)
export const MIXER_ADDRESSES: Record<string, Record<string, string>> = {
  USDC: {
    '100': '0x0000000000000000000000000000000000000000',
    '1000': '0x0000000000000000000000000000000000000000',
    '10000': '0x0000000000000000000000000000000000000000',
  },
  WETH: {
    '0.1': '0x0000000000000000000000000000000000000000',
    '1': '0x0000000000000000000000000000000000000000',
    '10': '0x0000000000000000000000000000000000000000',
  },
};

// Relayer API endpoint
export const RELAYER_API_URL = process.env.VITE_RELAYER_API_URL || 'http://localhost:3001';

// Anonymity period (1 day in seconds)
export const MIN_ANONYMITY_PERIOD = 86400;

// APY display format
export const APY_DECIMALS = 2;
