import React, { createContext, useContext, useState, useCallback, ReactNode } from 'react';
import { useAccount, usePublicClient, useWalletClient } from 'wagmi';
import { parseAbi } from 'viem';
import { Token, DepositNote, Chain } from '@/types';
import { createDeposit, encodeDepositNote, commitmentToHex } from '@/utils/crypto';
import { TOKENS, DENOMINATIONS, MIXER_ADDRESSES, MIN_ANONYMITY_PERIOD } from '@/utils/constants';
import PrivateCrypMixABI from '@/abis/PrivateCrypMix.json';
import ERC20ABI from '@/abis/ERC20.json';

interface MixerContextType {
  selectedToken: Token | null;
  selectedDenomination: bigint | null;
  mixerAddress: string | null;
  depositNotes: DepositNote[];
  isLoading: boolean;
  error: string | null;
  selectToken: (token: Token) => void;
  selectDenomination: (denomination: bigint) => void;
  deposit: () => Promise<DepositNote | null>;
  withdraw: (note: string, recipient: string, destinationChain?: Chain) => Promise<string | null>;
  getYieldEstimate: (period: number) => Promise<bigint | null>;
  getMixerStats: () => Promise<{ depositCount: number; totalDeposited: bigint } | null>;
  addNote: (note: DepositNote) => void;
  removeNote: (commitment: string) => void;
}

const MixerContext = createContext<MixerContextType | undefined>(undefined);

const erc20Abi = parseAbi([
  'function approve(address spender, uint256 amount) returns (bool)',
  'function allowance(address owner, address spender) view returns (uint256)',
  'function balanceOf(address account) view returns (uint256)',
]);

const mixerAbi = parseAbi([
  'function deposit(bytes32 commitment) external',
  'function withdraw(uint256[8] proof, bytes32 root, bytes32 nullifierHash, address recipient, address relayer, uint256 fee) external',
  'function withdrawCrossChain(uint256[8] proof, bytes32 root, bytes32 nullifierHash, address recipient, address relayer, uint256 fee, uint32 destinationDomain) external payable',
  'function estimateYield(uint256 period) external view returns (uint256)',
  'function getStats() external view returns (uint256 depositCount, uint256 totalDeposited, bytes32 currentRoot)',
  'function denomination() external view returns (uint256)',
]);

export function MixerProvider({ children }: { children: ReactNode }) {
  const { address } = useAccount();
  const publicClient = usePublicClient();
  const { data: walletClient } = useWalletClient();

  const [selectedToken, setSelectedToken] = useState<Token | null>(null);
  const [selectedDenomination, setSelectedDenomination] = useState<bigint | null>(null);
  const [mixerAddress, setMixerAddress] = useState<string | null>(null);
  const [depositNotes, setDepositNotes] = useState<DepositNote[]>(() => {
    const saved = localStorage.getItem('privateCrypMix_notes');
    return saved ? JSON.parse(saved) : [];
  });
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectToken = useCallback((token: Token) => {
    setSelectedToken(token);
    setSelectedDenomination(null);
    setMixerAddress(null);
  }, []);

  const selectDenomination = useCallback((denomination: bigint) => {
    setSelectedDenomination(denomination);

    if (selectedToken) {
      const denomKey = denomination.toString();
      const mixer = MIXER_ADDRESSES[selectedToken.symbol]?.[denomKey];
      setMixerAddress(mixer || null);
    }
  }, [selectedToken]);

  const addNote = useCallback((note: DepositNote) => {
    setDepositNotes(prev => {
      const updated = [...prev, note];
      localStorage.setItem('privateCrypMix_notes', JSON.stringify(updated));
      return updated;
    });
  }, []);

  const removeNote = useCallback((commitment: string) => {
    setDepositNotes(prev => {
      const updated = prev.filter(n => n.commitment !== commitment);
      localStorage.setItem('privateCrypMix_notes', JSON.stringify(updated));
      return updated;
    });
  }, []);

  const deposit = useCallback(async (): Promise<DepositNote | null> => {
    if (!address || !walletClient || !publicClient || !selectedToken || !selectedDenomination || !mixerAddress) {
      setError('Please connect wallet and select token/denomination');
      return null;
    }

    setIsLoading(true);
    setError(null);

    try {
      // Create deposit credentials
      const depositData = await createDeposit();
      const commitment = commitmentToHex(depositData.commitment);

      // Check allowance and approve if needed
      const allowance = await publicClient.readContract({
        address: selectedToken.address as `0x${string}`,
        abi: erc20Abi,
        functionName: 'allowance',
        args: [address, mixerAddress as `0x${string}`],
      });

      if ((allowance as bigint) < selectedDenomination) {
        const approveHash = await walletClient.writeContract({
          address: selectedToken.address as `0x${string}`,
          abi: erc20Abi,
          functionName: 'approve',
          args: [mixerAddress as `0x${string}`, selectedDenomination],
        });

        await publicClient.waitForTransactionReceipt({ hash: approveHash });
      }

      // Execute deposit
      const depositHash = await walletClient.writeContract({
        address: mixerAddress as `0x${string}`,
        abi: mixerAbi,
        functionName: 'deposit',
        args: [commitment as `0x${string}`],
      });

      await publicClient.waitForTransactionReceipt({ hash: depositHash });

      // Create and save deposit note
      const encoded = encodeDepositNote(
        depositData,
        mixerAddress,
        selectedDenomination.toString(),
        selectedToken.symbol
      );

      const note: DepositNote = {
        encoded,
        commitment,
        nullifierHash: commitmentToHex(depositData.nullifierHash),
        timestamp: Date.now(),
        mixerAddress,
        denomination: selectedDenomination.toString(),
        token: selectedToken.symbol,
      };

      addNote(note);

      return note;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Deposit failed';
      setError(errorMessage);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, [address, walletClient, publicClient, selectedToken, selectedDenomination, mixerAddress, addNote]);

  const withdraw = useCallback(async (
    note: string,
    recipient: string,
    destinationChain?: Chain
  ): Promise<string | null> => {
    if (!walletClient || !publicClient) {
      setError('Please connect wallet');
      return null;
    }

    setIsLoading(true);
    setError(null);

    try {
      // Decode the note
      const { decodeDepositNote } = await import('@/utils/crypto');
      const decoded = await decodeDepositNote(note);

      // For demo purposes, using mock proof
      // In production, this would generate actual ZK proof
      const mockProof: readonly [bigint, bigint, bigint, bigint, bigint, bigint, bigint, bigint] = [
        BigInt(0), BigInt(0), BigInt(0), BigInt(0),
        BigInt(0), BigInt(0), BigInt(0), BigInt(0)
      ];

      const mockRoot = '0x0000000000000000000000000000000000000000000000000000000000000000' as `0x${string}`;
      const nullifierHash = commitmentToHex(decoded.deposit.nullifierHash) as `0x${string}`;

      let txHash: string;

      if (destinationChain && destinationChain.connextDomain !== 1886350457) {
        // Cross-chain withdrawal
        txHash = await walletClient.writeContract({
          address: decoded.mixerAddress as `0x${string}`,
          abi: mixerAbi,
          functionName: 'withdrawCrossChain',
          args: [
            mockProof,
            mockRoot,
            nullifierHash,
            recipient as `0x${string}`,
            '0x0000000000000000000000000000000000000000' as `0x${string}`,
            BigInt(0),
            destinationChain.connextDomain,
          ],
          value: BigInt(10 ** 16), // 0.01 ETH for relayer fee
        });
      } else {
        // Same-chain withdrawal
        txHash = await walletClient.writeContract({
          address: decoded.mixerAddress as `0x${string}`,
          abi: mixerAbi,
          functionName: 'withdraw',
          args: [
            mockProof,
            mockRoot,
            nullifierHash,
            recipient as `0x${string}`,
            '0x0000000000000000000000000000000000000000' as `0x${string}`,
            BigInt(0),
          ],
        });
      }

      await publicClient.waitForTransactionReceipt({ hash: txHash as `0x${string}` });

      // Remove the used note
      removeNote(decoded.deposit.commitment.toString());

      return txHash;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Withdrawal failed';
      setError(errorMessage);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, [walletClient, publicClient, removeNote]);

  const getYieldEstimate = useCallback(async (period: number): Promise<bigint | null> => {
    if (!publicClient || !mixerAddress) return null;

    try {
      const estimate = await publicClient.readContract({
        address: mixerAddress as `0x${string}`,
        abi: mixerAbi,
        functionName: 'estimateYield',
        args: [BigInt(period)],
      });

      return estimate as bigint;
    } catch {
      return null;
    }
  }, [publicClient, mixerAddress]);

  const getMixerStats = useCallback(async (): Promise<{ depositCount: number; totalDeposited: bigint } | null> => {
    if (!publicClient || !mixerAddress) return null;

    try {
      const stats = await publicClient.readContract({
        address: mixerAddress as `0x${string}`,
        abi: mixerAbi,
        functionName: 'getStats',
      }) as [bigint, bigint, `0x${string}`];

      return {
        depositCount: Number(stats[0]),
        totalDeposited: stats[1],
      };
    } catch {
      return null;
    }
  }, [publicClient, mixerAddress]);

  const value: MixerContextType = {
    selectedToken,
    selectedDenomination,
    mixerAddress,
    depositNotes,
    isLoading,
    error,
    selectToken,
    selectDenomination,
    deposit,
    withdraw,
    getYieldEstimate,
    getMixerStats,
    addNote,
    removeNote,
  };

  return (
    <MixerContext.Provider value={value}>
      {children}
    </MixerContext.Provider>
  );
}

export function useMixer() {
  const context = useContext(MixerContext);
  if (context === undefined) {
    throw new Error('useMixer must be used within a MixerProvider');
  }
  return context;
}
