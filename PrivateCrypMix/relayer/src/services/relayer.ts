import { ethers, JsonRpcProvider, Wallet, Contract } from 'ethers';
import type { Logger } from 'pino';
import { v4 as uuidv4 } from 'uuid';

// Contract ABI for withdrawal function
const MIXER_ABI = [
  'function withdraw(uint256[8] proof, bytes32 root, bytes32 nullifierHash, address recipient, address relayer, uint256 fee) external',
  'function withdrawCrossChain(uint256[8] proof, bytes32 root, bytes32 nullifierHash, address recipient, address relayer, uint256 fee, uint32 destinationDomain) external payable',
  'function denomination() view returns (uint256)',
  'function isKnownRoot(bytes32 root) view returns (bool)',
  'function nullifierHashes(bytes32) view returns (bool)',
];

export interface WithdrawalRequest {
  id: string;
  mixerAddress: string;
  proof: string[];
  root: string;
  nullifierHash: string;
  recipient: string;
  fee: string;
  destinationDomain?: number;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  txHash?: string;
  error?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface RelayerConfig {
  privateKey: string;
  rpcUrl: string;
  minFeePercent: number;
  maxPendingTx: number;
}

export class RelayerService {
  private provider: JsonRpcProvider;
  private wallet: Wallet;
  private logger: Logger;
  private pendingRequests: Map<string, WithdrawalRequest>;
  private processingQueue: string[];
  private isProcessing: boolean;
  private config: RelayerConfig;

  constructor(logger: Logger) {
    this.logger = logger;
    this.pendingRequests = new Map();
    this.processingQueue = [];
    this.isProcessing = false;

    this.config = {
      privateKey: process.env.RELAYER_PRIVATE_KEY || '',
      rpcUrl: process.env.POLYGON_RPC_URL || 'https://polygon-rpc.com',
      minFeePercent: parseFloat(process.env.MIN_FEE_PERCENT || '0.1'),
      maxPendingTx: parseInt(process.env.MAX_PENDING_TX || '10'),
    };

    this.provider = new JsonRpcProvider(this.config.rpcUrl);

    if (this.config.privateKey) {
      this.wallet = new Wallet(this.config.privateKey, this.provider);
      this.logger.info({ address: this.wallet.address }, 'Relayer wallet initialized');
    } else {
      this.logger.warn('No private key provided, running in read-only mode');
      this.wallet = Wallet.createRandom().connect(this.provider);
    }

    // Start processing loop
    this.startProcessingLoop();
  }

  async submitWithdrawal(params: {
    mixerAddress: string;
    proof: string[];
    root: string;
    nullifierHash: string;
    recipient: string;
    fee: string;
    destinationDomain?: number;
  }): Promise<{ id: string }> {
    // Validate parameters
    await this.validateWithdrawal(params);

    // Create request
    const request: WithdrawalRequest = {
      id: uuidv4(),
      ...params,
      status: 'pending',
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    this.pendingRequests.set(request.id, request);
    this.processingQueue.push(request.id);

    this.logger.info({ id: request.id, recipient: params.recipient }, 'Withdrawal request submitted');

    return { id: request.id };
  }

  async getStatus(id: string): Promise<WithdrawalRequest | null> {
    return this.pendingRequests.get(id) || null;
  }

  async validateWithdrawal(params: {
    mixerAddress: string;
    proof: string[];
    root: string;
    nullifierHash: string;
    recipient: string;
    fee: string;
  }): Promise<void> {
    // Validate proof length
    if (params.proof.length !== 8) {
      throw new Error('Invalid proof length');
    }

    // Validate addresses
    if (!ethers.isAddress(params.mixerAddress)) {
      throw new Error('Invalid mixer address');
    }

    if (!ethers.isAddress(params.recipient)) {
      throw new Error('Invalid recipient address');
    }

    // Validate root is known
    const mixer = new Contract(params.mixerAddress, MIXER_ABI, this.provider);

    const isKnown = await mixer.isKnownRoot(params.root);
    if (!isKnown) {
      throw new Error('Unknown merkle root');
    }

    // Check if nullifier is already spent
    const isSpent = await mixer.nullifierHashes(params.nullifierHash);
    if (isSpent) {
      throw new Error('Nullifier already spent');
    }

    // Validate fee is sufficient
    const denomination = await mixer.denomination();
    const minFee = denomination * BigInt(Math.floor(this.config.minFeePercent * 100)) / BigInt(10000);
    const fee = BigInt(params.fee);

    if (fee < minFee) {
      throw new Error(`Fee too low. Minimum: ${minFee.toString()}`);
    }
  }

  private async startProcessingLoop(): Promise<void> {
    setInterval(async () => {
      if (this.isProcessing || this.processingQueue.length === 0) {
        return;
      }

      this.isProcessing = true;

      try {
        const id = this.processingQueue.shift();
        if (!id) return;

        const request = this.pendingRequests.get(id);
        if (!request) return;

        await this.processWithdrawal(request);
      } catch (error) {
        this.logger.error({ error }, 'Error in processing loop');
      } finally {
        this.isProcessing = false;
      }
    }, 5000); // Check every 5 seconds
  }

  private async processWithdrawal(request: WithdrawalRequest): Promise<void> {
    this.logger.info({ id: request.id }, 'Processing withdrawal');

    request.status = 'processing';
    request.updatedAt = new Date();

    try {
      const mixer = new Contract(request.mixerAddress, MIXER_ABI, this.wallet);

      // Convert proof to the correct format
      const proof = request.proof.map(p => BigInt(p)) as [bigint, bigint, bigint, bigint, bigint, bigint, bigint, bigint];

      let tx;

      if (request.destinationDomain) {
        // Cross-chain withdrawal
        const relayerFee = ethers.parseEther('0.01'); // Fixed relayer fee for cross-chain

        tx = await mixer.withdrawCrossChain(
          proof,
          request.root,
          request.nullifierHash,
          request.recipient,
          this.wallet.address,
          BigInt(request.fee),
          request.destinationDomain,
          { value: relayerFee }
        );
      } else {
        // Same-chain withdrawal
        tx = await mixer.withdraw(
          proof,
          request.root,
          request.nullifierHash,
          request.recipient,
          this.wallet.address,
          BigInt(request.fee)
        );
      }

      this.logger.info({ id: request.id, txHash: tx.hash }, 'Transaction submitted');

      // Wait for confirmation
      const receipt = await tx.wait();

      request.status = 'completed';
      request.txHash = receipt.hash;
      request.updatedAt = new Date();

      this.logger.info({ id: request.id, txHash: receipt.hash }, 'Withdrawal completed');
    } catch (error) {
      request.status = 'failed';
      request.error = error instanceof Error ? error.message : 'Unknown error';
      request.updatedAt = new Date();

      this.logger.error({ id: request.id, error: request.error }, 'Withdrawal failed');
    }
  }

  async getRelayerInfo(): Promise<{
    address: string;
    balance: string;
    pendingCount: number;
    minFeePercent: number;
  }> {
    const balance = await this.provider.getBalance(this.wallet.address);

    return {
      address: this.wallet.address,
      balance: ethers.formatEther(balance),
      pendingCount: this.processingQueue.length,
      minFeePercent: this.config.minFeePercent,
    };
  }

  async shutdown(): Promise<void> {
    this.logger.info('Shutting down relayer service');
    // Wait for pending transactions to complete
    while (this.isProcessing) {
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
  }
}
