import React, { useState, useEffect } from 'react';
import { useAccount } from 'wagmi';
import { useMixer } from '@/contexts/MixerContext';
import { TOKENS, DENOMINATIONS, MIN_ANONYMITY_PERIOD } from '@/utils/constants';
import { formatAmount } from '@/utils/crypto';
import toast from 'react-hot-toast';

export function DepositView() {
  const { isConnected } = useAccount();
  const {
    selectedToken,
    selectedDenomination,
    mixerAddress,
    isLoading,
    error,
    selectToken,
    selectDenomination,
    deposit,
    getYieldEstimate,
    getMixerStats,
  } = useMixer();

  const [yieldEstimate, setYieldEstimate] = useState<{
    daily: string;
    weekly: string;
    monthly: string;
    yearly: string;
  } | null>(null);

  const [mixerStats, setMixerStats] = useState<{
    depositCount: number;
    totalDeposited: string;
  } | null>(null);

  const [depositNote, setDepositNote] = useState<string | null>(null);
  const [showNoteModal, setShowNoteModal] = useState(false);

  const tokens = Object.values(TOKENS);
  const denominations = selectedToken ? DENOMINATIONS[selectedToken.symbol] || [] : [];

  // Fetch yield estimates when denomination changes
  useEffect(() => {
    async function fetchYieldEstimate() {
      if (!selectedDenomination || !mixerAddress || !selectedToken) {
        setYieldEstimate(null);
        return;
      }

      const day = 86400;
      const [daily, weekly, monthly, yearly] = await Promise.all([
        getYieldEstimate(day),
        getYieldEstimate(day * 7),
        getYieldEstimate(day * 30),
        getYieldEstimate(day * 365),
      ]);

      if (daily && weekly && monthly && yearly) {
        setYieldEstimate({
          daily: formatAmount(daily, selectedToken.decimals),
          weekly: formatAmount(weekly, selectedToken.decimals),
          monthly: formatAmount(monthly, selectedToken.decimals),
          yearly: formatAmount(yearly, selectedToken.decimals),
        });
      }
    }

    fetchYieldEstimate();
  }, [selectedDenomination, mixerAddress, selectedToken, getYieldEstimate]);

  // Fetch mixer stats
  useEffect(() => {
    async function fetchStats() {
      if (!mixerAddress || !selectedToken) {
        setMixerStats(null);
        return;
      }

      const stats = await getMixerStats();
      if (stats) {
        setMixerStats({
          depositCount: stats.depositCount,
          totalDeposited: formatAmount(stats.totalDeposited, selectedToken.decimals),
        });
      }
    }

    fetchStats();
  }, [mixerAddress, selectedToken, getMixerStats]);

  const handleDeposit = async () => {
    const note = await deposit();
    if (note) {
      setDepositNote(note.encoded);
      setShowNoteModal(true);
      toast.success('Deposit successful!');
    } else if (error) {
      toast.error(error);
    }
  };

  const copyNote = () => {
    if (depositNote) {
      navigator.clipboard.writeText(depositNote);
      toast.success('Note copied to clipboard!');
    }
  };

  const downloadNote = () => {
    if (depositNote) {
      const blob = new Blob([depositNote], { type: 'text/plain' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `privatecrypmix-note-${Date.now()}.txt`;
      a.click();
      URL.revokeObjectURL(url);
    }
  };

  return (
    <div className="max-w-2xl mx-auto">
      {/* Header */}
      <div className="text-center mb-8">
        <h1 className="text-3xl font-bold text-white mb-2">Deposit</h1>
        <p className="text-dark-400">
          Deposit tokens into the mixer to anonymize your transactions and earn yield
        </p>
      </div>

      {/* Main Card */}
      <div className="bg-dark-900 rounded-2xl border border-dark-800 p-6 space-y-6">
        {/* Token Selection */}
        <div>
          <label className="block text-sm font-medium text-dark-300 mb-3">
            Select Token
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {tokens.map((token) => (
              <button
                key={token.symbol}
                onClick={() => selectToken(token)}
                className={`p-4 rounded-xl border transition-all ${
                  selectedToken?.symbol === token.symbol
                    ? 'border-primary-500 bg-primary-500/10'
                    : 'border-dark-700 bg-dark-800 hover:border-dark-600'
                }`}
              >
                <span className="text-white font-medium">{token.symbol}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Denomination Selection */}
        {selectedToken && (
          <div>
            <label className="block text-sm font-medium text-dark-300 mb-3">
              Select Amount
            </label>
            <div className="grid grid-cols-3 gap-3">
              {denominations.map((denom, idx) => (
                <button
                  key={idx}
                  onClick={() => selectDenomination(denom)}
                  className={`p-4 rounded-xl border transition-all ${
                    selectedDenomination === denom
                      ? 'border-primary-500 bg-primary-500/10'
                      : 'border-dark-700 bg-dark-800 hover:border-dark-600'
                  }`}
                >
                  <span className="text-white font-medium">
                    {formatAmount(denom, selectedToken.decimals)} {selectedToken.symbol}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Yield Estimate */}
        {yieldEstimate && selectedToken && (
          <div className="bg-dark-800 rounded-xl p-4">
            <h3 className="text-sm font-medium text-dark-300 mb-3">
              Estimated Yield (from Aave)
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div>
                <p className="text-xs text-dark-400">Daily</p>
                <p className="text-white font-medium">
                  {yieldEstimate.daily} {selectedToken.symbol}
                </p>
              </div>
              <div>
                <p className="text-xs text-dark-400">Weekly</p>
                <p className="text-white font-medium">
                  {yieldEstimate.weekly} {selectedToken.symbol}
                </p>
              </div>
              <div>
                <p className="text-xs text-dark-400">Monthly</p>
                <p className="text-white font-medium">
                  {yieldEstimate.monthly} {selectedToken.symbol}
                </p>
              </div>
              <div>
                <p className="text-xs text-dark-400">Yearly</p>
                <p className="text-white font-medium">
                  {yieldEstimate.yearly} {selectedToken.symbol}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Mixer Stats */}
        {mixerStats && (
          <div className="flex items-center justify-between p-4 bg-dark-800 rounded-xl">
            <div>
              <p className="text-xs text-dark-400">Current Anonymity Set</p>
              <p className="text-white font-medium">{mixerStats.depositCount} deposits</p>
            </div>
            <div className="text-right">
              <p className="text-xs text-dark-400">Total Value Locked</p>
              <p className="text-white font-medium">
                {mixerStats.totalDeposited} {selectedToken?.symbol}
              </p>
            </div>
          </div>
        )}

        {/* Anonymity Period Notice */}
        <div className="bg-yellow-500/10 border border-yellow-500/20 rounded-xl p-4">
          <div className="flex items-start space-x-3">
            <svg className="w-5 h-5 text-yellow-500 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
            <div>
              <p className="text-yellow-500 font-medium text-sm">Anonymity Period</p>
              <p className="text-yellow-500/70 text-sm mt-1">
                You must wait {MIN_ANONYMITY_PERIOD / 86400} day(s) after depositing before you can withdraw.
                This ensures stronger privacy guarantees.
              </p>
            </div>
          </div>
        </div>

        {/* Deposit Button */}
        {!isConnected ? (
          <div className="text-center p-4 bg-dark-800 rounded-xl">
            <p className="text-dark-400">Please connect your wallet to deposit</p>
          </div>
        ) : (
          <button
            onClick={handleDeposit}
            disabled={!selectedDenomination || isLoading}
            className={`w-full py-4 rounded-xl font-semibold text-lg transition-all ${
              !selectedDenomination || isLoading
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
              `Deposit ${selectedDenomination ? formatAmount(selectedDenomination, selectedToken?.decimals || 18) : ''} ${selectedToken?.symbol || ''}`
            )}
          </button>
        )}
      </div>

      {/* Note Modal */}
      {showNoteModal && depositNote && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-dark-900 rounded-2xl border border-dark-800 p-6 max-w-lg w-full">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-bold text-white">Save Your Note</h3>
              <button
                onClick={() => setShowNoteModal(false)}
                className="text-dark-400 hover:text-white"
              >
                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4 mb-4">
              <p className="text-red-400 text-sm">
                <strong>Important:</strong> This note is required to withdraw your funds.
                Save it securely - if you lose it, you will NOT be able to recover your deposit.
              </p>
            </div>

            <div className="bg-dark-800 rounded-xl p-4 mb-4">
              <code className="text-xs text-dark-300 break-all font-mono">
                {depositNote}
              </code>
            </div>

            <div className="flex space-x-3">
              <button
                onClick={copyNote}
                className="flex-1 py-3 rounded-xl border border-dark-700 text-white font-medium hover:bg-dark-800 transition-colors"
              >
                Copy Note
              </button>
              <button
                onClick={downloadNote}
                className="flex-1 py-3 rounded-xl bg-primary-500 text-white font-medium hover:bg-primary-400 transition-colors"
              >
                Download Note
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
