import React, { useState } from 'react';
import { useAccount } from 'wagmi';
import { useMixer } from '@/contexts/MixerContext';
import { SUPPORTED_CHAINS } from '@/utils/constants';
import { Chain } from '@/types';
import toast from 'react-hot-toast';

export function WithdrawView() {
  const { isConnected, address } = useAccount();
  const { isLoading, error, withdraw } = useMixer();

  const [note, setNote] = useState('');
  const [recipient, setRecipient] = useState('');
  const [selectedChain, setSelectedChain] = useState<Chain>(SUPPORTED_CHAINS[0]);
  const [useRelayer, setUseRelayer] = useState(false);

  const handleWithdraw = async () => {
    if (!note) {
      toast.error('Please enter your deposit note');
      return;
    }

    if (!recipient) {
      toast.error('Please enter recipient address');
      return;
    }

    // Validate address format
    if (!/^0x[a-fA-F0-9]{40}$/.test(recipient)) {
      toast.error('Invalid recipient address');
      return;
    }

    const txHash = await withdraw(note, recipient, selectedChain);

    if (txHash) {
      toast.success('Withdrawal successful!');
      setNote('');
      setRecipient('');
    } else if (error) {
      toast.error(error);
    }
  };

  const useSelfAsRecipient = () => {
    if (address) {
      setRecipient(address);
    }
  };

  return (
    <div className="max-w-2xl mx-auto">
      {/* Header */}
      <div className="text-center mb-8">
        <h1 className="text-3xl font-bold text-white mb-2">Withdraw</h1>
        <p className="text-dark-400">
          Withdraw your funds to any address on supported chains
        </p>
      </div>

      {/* Main Card */}
      <div className="bg-dark-900 rounded-2xl border border-dark-800 p-6 space-y-6">
        {/* Deposit Note Input */}
        <div>
          <label className="block text-sm font-medium text-dark-300 mb-2">
            Deposit Note
          </label>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Paste your deposit note here..."
            className="w-full h-32 px-4 py-3 bg-dark-800 border border-dark-700 rounded-xl text-white placeholder-dark-500 focus:outline-none focus:border-primary-500 resize-none font-mono text-sm"
          />
          <p className="text-xs text-dark-400 mt-1">
            This is the note you received when making a deposit
          </p>
        </div>

        {/* Destination Chain */}
        <div>
          <label className="block text-sm font-medium text-dark-300 mb-3">
            Destination Chain
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {SUPPORTED_CHAINS.map((chain) => (
              <button
                key={chain.id}
                onClick={() => setSelectedChain(chain)}
                className={`p-4 rounded-xl border transition-all ${
                  selectedChain.id === chain.id
                    ? 'border-primary-500 bg-primary-500/10'
                    : 'border-dark-700 bg-dark-800 hover:border-dark-600'
                }`}
              >
                <span className="text-white font-medium">{chain.name}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Recipient Address */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="block text-sm font-medium text-dark-300">
              Recipient Address
            </label>
            {isConnected && (
              <button
                onClick={useSelfAsRecipient}
                className="text-xs text-primary-400 hover:text-primary-300"
              >
                Use my address
              </button>
            )}
          </div>
          <input
            type="text"
            value={recipient}
            onChange={(e) => setRecipient(e.target.value)}
            placeholder="0x..."
            className="w-full px-4 py-3 bg-dark-800 border border-dark-700 rounded-xl text-white placeholder-dark-500 focus:outline-none focus:border-primary-500 font-mono"
          />
          <p className="text-xs text-dark-400 mt-1">
            The address that will receive the funds on {selectedChain.name}
          </p>
        </div>

        {/* Relayer Option */}
        <div className="bg-dark-800 rounded-xl p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-white font-medium text-sm">Use Relayer</p>
              <p className="text-dark-400 text-xs mt-1">
                A relayer will submit the transaction for you to preserve privacy
              </p>
            </div>
            <button
              onClick={() => setUseRelayer(!useRelayer)}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                useRelayer ? 'bg-primary-500' : 'bg-dark-600'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  useRelayer ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {useRelayer && (
            <div className="mt-4 pt-4 border-t border-dark-700">
              <div className="flex items-center justify-between text-sm">
                <span className="text-dark-400">Relayer Fee</span>
                <span className="text-white">0.1%</span>
              </div>
            </div>
          )}
        </div>

        {/* Cross-chain Info */}
        {selectedChain.id !== 137 && (
          <div className="bg-blue-500/10 border border-blue-500/20 rounded-xl p-4">
            <div className="flex items-start space-x-3">
              <svg className="w-5 h-5 text-blue-500 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <div>
                <p className="text-blue-500 font-medium text-sm">Cross-Chain Withdrawal</p>
                <p className="text-blue-500/70 text-sm mt-1">
                  Your funds will be bridged from Polygon to {selectedChain.name} via Connext.
                  This may take 30-60 minutes to complete.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Privacy Warning */}
        <div className="bg-dark-800 rounded-xl p-4">
          <div className="flex items-start space-x-3">
            <svg className="w-5 h-5 text-primary-400 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
            </svg>
            <div>
              <p className="text-dark-300 text-sm">
                <strong className="text-white">Privacy Tips:</strong>
              </p>
              <ul className="text-dark-400 text-sm mt-2 space-y-1 list-disc list-inside">
                <li>Wait for more deposits before withdrawing for better anonymity</li>
                <li>Use a new address that has no connection to your deposit address</li>
                <li>Consider using a relayer to avoid gas payment linking</li>
                <li>Withdraw at different times than when you deposited</li>
              </ul>
            </div>
          </div>
        </div>

        {/* Withdraw Button */}
        {!isConnected ? (
          <div className="text-center p-4 bg-dark-800 rounded-xl">
            <p className="text-dark-400">Please connect your wallet to withdraw</p>
          </div>
        ) : (
          <button
            onClick={handleWithdraw}
            disabled={!note || !recipient || isLoading}
            className={`w-full py-4 rounded-xl font-semibold text-lg transition-all ${
              !note || !recipient || isLoading
                ? 'bg-dark-700 text-dark-400 cursor-not-allowed'
                : 'bg-gradient-to-r from-primary-500 to-primary-600 text-white hover:from-primary-400 hover:to-primary-500'
            }`}
          >
            {isLoading ? (
              <span className="flex items-center justify-center">
                <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                Processing...
              </span>
            ) : (
              `Withdraw to ${selectedChain.name}`
            )}
          </button>
        )}
      </div>
    </div>
  );
}
