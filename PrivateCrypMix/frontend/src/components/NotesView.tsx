import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMixer } from '@/contexts/MixerContext';
import { shortenAddress, formatAmount } from '@/utils/crypto';
import { TOKENS, MIN_ANONYMITY_PERIOD } from '@/utils/constants';
import toast from 'react-hot-toast';

export function NotesView() {
  const navigate = useNavigate();
  const { depositNotes, removeNote } = useMixer();
  const [expandedNote, setExpandedNote] = useState<string | null>(null);

  const copyNote = (encoded: string) => {
    navigator.clipboard.writeText(encoded);
    toast.success('Note copied to clipboard!');
  };

  const downloadNote = (encoded: string, timestamp: number) => {
    const blob = new Blob([encoded], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `privatecrypmix-note-${timestamp}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const isWithdrawable = (timestamp: number) => {
    return Date.now() >= timestamp + MIN_ANONYMITY_PERIOD * 1000;
  };

  const getTimeRemaining = (timestamp: number) => {
    const unlockTime = timestamp + MIN_ANONYMITY_PERIOD * 1000;
    const remaining = unlockTime - Date.now();

    if (remaining <= 0) return 'Ready to withdraw';

    const hours = Math.floor(remaining / (1000 * 60 * 60));
    const minutes = Math.floor((remaining % (1000 * 60 * 60)) / (1000 * 60));

    if (hours > 0) {
      return `${hours}h ${minutes}m remaining`;
    }
    return `${minutes}m remaining`;
  };

  const handleWithdraw = (encoded: string) => {
    navigate('/withdraw', { state: { note: encoded } });
  };

  const handleDelete = (commitment: string) => {
    if (confirm('Are you sure you want to delete this note? This action cannot be undone.')) {
      removeNote(commitment);
      toast.success('Note deleted');
    }
  };

  return (
    <div className="max-w-4xl mx-auto">
      {/* Header */}
      <div className="text-center mb-8">
        <h1 className="text-3xl font-bold text-white mb-2">My Notes</h1>
        <p className="text-dark-400">
          Manage your deposit notes and track their status
        </p>
      </div>

      {/* Notes List */}
      {depositNotes.length === 0 ? (
        <div className="bg-dark-900 rounded-2xl border border-dark-800 p-12 text-center">
          <div className="w-16 h-16 bg-dark-800 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-dark-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
          </div>
          <h3 className="text-xl font-semibold text-white mb-2">No Notes Yet</h3>
          <p className="text-dark-400 mb-6">
            Make a deposit to receive your first note
          </p>
          <button
            onClick={() => navigate('/')}
            className="px-6 py-3 bg-primary-500 text-white font-medium rounded-xl hover:bg-primary-400 transition-colors"
          >
            Make a Deposit
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {depositNotes.map((note) => {
            const token = TOKENS[note.token];
            const withdrawable = isWithdrawable(note.timestamp);

            return (
              <div
                key={note.commitment}
                className="bg-dark-900 rounded-2xl border border-dark-800 overflow-hidden"
              >
                {/* Note Header */}
                <div
                  className="p-4 cursor-pointer hover:bg-dark-800/50 transition-colors"
                  onClick={() => setExpandedNote(expandedNote === note.commitment ? null : note.commitment)}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-4">
                      <div className="w-10 h-10 bg-primary-500/20 rounded-full flex items-center justify-center">
                        <span className="text-primary-400 font-bold text-sm">{note.token}</span>
                      </div>
                      <div>
                        <p className="text-white font-medium">
                          {formatAmount(BigInt(note.denomination), token?.decimals || 18)} {note.token}
                        </p>
                        <p className="text-dark-400 text-sm">
                          {new Date(note.timestamp).toLocaleDateString()} at{' '}
                          {new Date(note.timestamp).toLocaleTimeString()}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center space-x-4">
                      <div className="text-right">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                            withdrawable
                              ? 'bg-green-500/20 text-green-400'
                              : 'bg-yellow-500/20 text-yellow-400'
                          }`}
                        >
                          {getTimeRemaining(note.timestamp)}
                        </span>
                      </div>
                      <svg
                        className={`w-5 h-5 text-dark-400 transform transition-transform ${
                          expandedNote === note.commitment ? 'rotate-180' : ''
                        }`}
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                      </svg>
                    </div>
                  </div>
                </div>

                {/* Expanded Details */}
                {expandedNote === note.commitment && (
                  <div className="border-t border-dark-800 p-4 space-y-4">
                    {/* Commitment Hash */}
                    <div>
                      <label className="block text-xs text-dark-400 mb-1">Commitment</label>
                      <p className="text-dark-300 font-mono text-xs break-all">
                        {note.commitment}
                      </p>
                    </div>

                    {/* Mixer Address */}
                    <div>
                      <label className="block text-xs text-dark-400 mb-1">Mixer Contract</label>
                      <p className="text-dark-300 font-mono text-xs">
                        {shortenAddress(note.mixerAddress, 8)}
                      </p>
                    </div>

                    {/* Note (hidden by default) */}
                    <div>
                      <label className="block text-xs text-dark-400 mb-1">Encrypted Note</label>
                      <div className="bg-dark-800 rounded-lg p-3">
                        <code className="text-dark-300 text-xs break-all font-mono">
                          {note.encoded.slice(0, 50)}...
                        </code>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex flex-wrap gap-3 pt-2">
                      <button
                        onClick={() => copyNote(note.encoded)}
                        className="flex items-center px-4 py-2 bg-dark-800 text-dark-300 rounded-lg hover:bg-dark-700 hover:text-white transition-colors text-sm"
                      >
                        <svg className="w-4 h-4 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                        </svg>
                        Copy Note
                      </button>

                      <button
                        onClick={() => downloadNote(note.encoded, note.timestamp)}
                        className="flex items-center px-4 py-2 bg-dark-800 text-dark-300 rounded-lg hover:bg-dark-700 hover:text-white transition-colors text-sm"
                      >
                        <svg className="w-4 h-4 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                        </svg>
                        Download
                      </button>

                      <button
                        onClick={() => handleWithdraw(note.encoded)}
                        disabled={!withdrawable}
                        className={`flex items-center px-4 py-2 rounded-lg text-sm ${
                          withdrawable
                            ? 'bg-primary-500 text-white hover:bg-primary-400'
                            : 'bg-dark-700 text-dark-500 cursor-not-allowed'
                        } transition-colors`}
                      >
                        <svg className="w-4 h-4 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                        </svg>
                        Withdraw
                      </button>

                      <button
                        onClick={() => handleDelete(note.commitment)}
                        className="flex items-center px-4 py-2 bg-red-500/20 text-red-400 rounded-lg hover:bg-red-500/30 transition-colors text-sm ml-auto"
                      >
                        <svg className="w-4 h-4 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                        Delete
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Import Note Section */}
      <div className="mt-8">
        <ImportNoteSection />
      </div>
    </div>
  );
}

function ImportNoteSection() {
  const { addNote } = useMixer();
  const [importNote, setImportNote] = useState('');
  const [isImporting, setIsImporting] = useState(false);

  const handleImport = async () => {
    if (!importNote.trim()) {
      toast.error('Please enter a note to import');
      return;
    }

    setIsImporting(true);

    try {
      const { decodeDepositNote, commitmentToHex } = await import('@/utils/crypto');
      const decoded = await decodeDepositNote(importNote);

      const note = {
        encoded: importNote,
        commitment: commitmentToHex(decoded.deposit.commitment),
        nullifierHash: commitmentToHex(decoded.deposit.nullifierHash),
        timestamp: decoded.timestamp,
        mixerAddress: decoded.mixerAddress,
        denomination: decoded.denomination,
        token: decoded.tokenSymbol,
      };

      addNote(note);
      setImportNote('');
      toast.success('Note imported successfully!');
    } catch (err) {
      toast.error('Invalid note format');
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <div className="bg-dark-900 rounded-2xl border border-dark-800 p-6">
      <h3 className="text-lg font-semibold text-white mb-4">Import Note</h3>
      <p className="text-dark-400 text-sm mb-4">
        Import a note from a backup or another device
      </p>
      <div className="flex space-x-3">
        <input
          type="text"
          value={importNote}
          onChange={(e) => setImportNote(e.target.value)}
          placeholder="Paste your note here..."
          className="flex-1 px-4 py-3 bg-dark-800 border border-dark-700 rounded-xl text-white placeholder-dark-500 focus:outline-none focus:border-primary-500 font-mono text-sm"
        />
        <button
          onClick={handleImport}
          disabled={isImporting}
          className="px-6 py-3 bg-primary-500 text-white font-medium rounded-xl hover:bg-primary-400 transition-colors disabled:opacity-50"
        >
          {isImporting ? 'Importing...' : 'Import'}
        </button>
      </div>
    </div>
  );
}
