# PrivateCrypMix

A cross-chain, privacy-preserving crypto mixer that enables anonymous transfers while generating passive yield during a fixed holding period. The platform combines TornadoCash-style privacy with DeFi lending to offer users a secure and incentive-aligned way to shield transactions across chains.

## Features

- **Privacy-Preserving Transfers**: Uses zkSNARK proofs to unlink deposits from withdrawals
- **Yield Generation**: Deposits earn yield through Aave's lending protocol
- **Cross-Chain Support**: Withdraw to multiple chains via Connext bridge
- **Fixed Denominations**: Enhanced anonymity through standardized deposit sizes
- **Anonymity Period**: Enforced waiting period for stronger privacy guarantees

## Architecture

```
PrivateCrypMix/
├── contracts/           # Solidity smart contracts
│   ├── src/            # Main contract source files
│   ├── interfaces/     # External protocol interfaces
│   ├── lib/            # Utility libraries (Merkle tree)
│   ├── test/           # Forge tests
│   └── script/         # Deployment scripts
├── circuits/           # zkSNARK circuits (Circom)
│   └── lib/            # Proof generation utilities
├── frontend/           # React TypeScript dApp
│   └── src/
│       ├── components/ # UI components
│       ├── contexts/   # React contexts
│       ├── hooks/      # Custom hooks
│       ├── utils/      # Utility functions
│       └── types/      # TypeScript types
└── relayer/            # Backend relayer service
    └── src/
        ├── routes/     # API routes
        └── services/   # Business logic
```

## Technology Stack

- **Smart Contracts**: Solidity 0.8.20, Foundry
- **Privacy**: Circom zkSNARKs, Groth16 proving system
- **Frontend**: React 18, TypeScript, Vite, TailwindCSS
- **Web3**: wagmi, viem, RainbowKit
- **Backend**: Node.js, Express, TypeScript
- **Integrations**: Aave V3, Connext

## Prerequisites

- Node.js 18+
- Foundry (for smart contracts)
- Circom 2.1+ (for circuits)
- A funded wallet for deployment

## Quick Start

### 1. Clone and Install Dependencies

```bash
# Clone the repository
git clone <repository-url>
cd PrivateCrypMix

# Install root dependencies
npm install

# Install frontend dependencies
cd frontend && npm install && cd ..

# Install relayer dependencies
cd relayer && npm install && cd ..

# Install circuit dependencies
cd circuits && npm install && cd ..
```

### 2. Compile Smart Contracts

```bash
cd contracts

# Install Foundry dependencies
forge install OpenZeppelin/openzeppelin-contracts --no-commit

# Compile contracts
forge build

# Run tests
forge test
```

### 3. Compile ZK Circuits

```bash
cd circuits

# Compile the circuit
npm run compile

# Download Powers of Tau (for trusted setup)
wget https://hermez.s3-eu-west-1.amazonaws.com/powersOfTau28_hez_final_20.ptau -O pot20_final.ptau

# Generate proving key
npm run setup

# Contribute to trusted setup
npm run contribute

# Export verification key
npm run export-vkey

# Generate Solidity verifier
npm run export-verifier
```

### 4. Deploy Contracts

```bash
cd contracts

# Set environment variables
export PRIVATE_KEY=your_private_key
export POLYGON_RPC_URL=your_polygon_rpc

# Deploy to Polygon mainnet
forge script script/Deploy.s.sol --rpc-url $POLYGON_RPC_URL --broadcast

# Or deploy to Mumbai testnet
forge script script/Deploy.s.sol:DeployTestnet --rpc-url $MUMBAI_RPC_URL --broadcast
```

### 5. Start Frontend

```bash
cd frontend

# Create environment file
cp .env.example .env
# Edit .env with your configuration

# Start development server
npm run dev
```

### 6. Start Relayer (Optional)

```bash
cd relayer

# Create environment file
cp .env.example .env
# Edit .env with your configuration

# Start development server
npm run dev
```

## Smart Contract Addresses

After deployment, update the addresses in:
- `frontend/src/utils/constants.ts`
- `relayer/.env`

### Polygon Mainnet

| Contract | Address |
|----------|---------|
| Groth16Verifier | `0x...` |
| PrivateCrypMixFactory | `0x...` |
| USDC 100 Mixer | `0x...` |
| USDC 1000 Mixer | `0x...` |

## Usage Guide

### Making a Deposit

1. Connect your wallet (MetaMask, WalletConnect, etc.)
2. Select the token (USDC, WETH, etc.)
3. Choose a fixed denomination (100, 1000, 10000)
4. Approve the token spending
5. Confirm the deposit transaction
6. **IMPORTANT**: Save the deposit note securely

### Making a Withdrawal

1. Wait for the anonymity period (24 hours minimum)
2. Enter your deposit note
3. Select destination chain (Polygon, Ethereum, Arbitrum, etc.)
4. Enter recipient address (can be any address)
5. Optionally enable relayer for enhanced privacy
6. Submit withdrawal

### Privacy Tips

- Wait for more deposits before withdrawing
- Use a fresh address with no previous activity
- Use the relayer service to avoid gas payment linking
- Withdraw at different times than your deposit
- Consider withdrawing to a different chain

## API Reference

### Relayer Endpoints

#### POST /api/withdraw
Submit a withdrawal request to the relayer.

```json
{
  "mixerAddress": "0x...",
  "proof": ["0x...", ...],
  "root": "0x...",
  "nullifierHash": "0x...",
  "recipient": "0x...",
  "fee": "1000000",
  "destinationDomain": 6648936
}
```

#### GET /api/withdraw/:id
Get withdrawal status.

#### GET /api/status
Get relayer status and supported mixers.

## Security Considerations

1. **Note Security**: The deposit note is the only way to withdraw funds. Store it securely.
2. **Smart Contract Audits**: This is experimental software. Use at your own risk.
3. **Relayer Trust**: When using a relayer, ensure you trust the relayer operator.
4. **Front-Running**: Withdrawals should be done through a relayer or using Flashbots.

## Development

### Running Tests

```bash
# Smart contract tests
cd contracts && forge test

# Frontend tests
cd frontend && npm test

# Relayer tests
cd relayer && npm test
```

### Generating ZK Proofs

```typescript
import { createDeposit, generateWithdrawProof } from './circuits/lib/generate-proof';

// Create deposit
const deposit = await createDeposit();
console.log('Commitment:', deposit.commitment.toString(16));

// Generate withdrawal proof
const { proof, publicSignals } = await generateWithdrawProof(
  deposit,
  merkleTree,
  leafIndex,
  recipientAddress
);
```

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Run tests
5. Submit a pull request

## License

MIT License - see LICENSE file for details.

## Disclaimer

This software is experimental and provided "as is". Use at your own risk. The developers are not responsible for any loss of funds.

## Acknowledgments

- [Tornado Cash](https://github.com/tornadocash) - Privacy pool design inspiration
- [Aave](https://aave.com) - Lending protocol integration
- [Connext](https://connext.network) - Cross-chain bridge
- [Circom](https://github.com/iden3/circom) - zkSNARK circuit compiler
