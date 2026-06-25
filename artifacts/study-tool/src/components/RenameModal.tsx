import { useState } from 'react';
import { X, Check, Loader2, Pencil } from 'lucide-react';
import { supabase } from '../lib/supabase';
import type { StudyFile } from '../types';

interface RenameModalProps {
  isOpen: boolean;
  onClose: () => void;
  file: StudyFile | null;
  onRenameSuccess: () => void;
}

export default function RenameModal({ isOpen, onClose, file, onRenameSuccess }: RenameModalProps) {
  const [newName, setNewName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleRename = async () => {
    if (!file || !newName.trim()) return;

    setLoading(true);
    setError(null);

    try {
      const { error: dbError } = await supabase
        .from('study_files')
        .update({ file_name: newName.trim() })
        .eq('id', file.id);

      if (dbError) throw dbError;

      setSuccess(true);
      setTimeout(() => {
        onRenameSuccess();
        handleClose();
      }, 600);
    } catch (err) {
      console.error('Rename error:', err);
      setError(err instanceof Error ? err.message : 'Rename failed');
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    setNewName('');
    setError(null);
    setSuccess(false);
    onClose();
  };

  if (!isOpen || !file) return null;

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center z-50">
      <div className="bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl w-full sm:max-w-md p-6 sm:p-8">
        <div className="flex justify-between items-center mb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-emerald-100 rounded-xl flex items-center justify-center">
              <Pencil className="w-5 h-5 text-emerald-600" />
            </div>
            <h2 className="text-xl font-bold text-gray-800">Rename File</h2>
          </div>
          <button onClick={handleClose} className="p-1 rounded-full hover:bg-gray-100">
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        {success ? (
          <div className="flex flex-col items-center py-6 text-emerald-600">
            <div className="w-14 h-14 bg-emerald-100 rounded-full flex items-center justify-center mb-3">
              <Check className="w-7 h-7" />
            </div>
            <p className="font-semibold">Renamed successfully!</p>
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">Current Name</label>
              <p className="px-4 py-3 rounded-xl bg-gray-50 text-gray-500 text-sm truncate">{file.file_name}</p>
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">New Name</label>
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Enter new file name..."
                className="w-full px-4 py-3 rounded-xl border-2 border-gray-200 focus:border-emerald-500 focus:outline-none transition-colors text-base"
                onKeyDown={(e) => e.key === 'Enter' && handleRename()}
                autoFocus
              />
            </div>

            {error && (
              <div className="bg-red-50 border border-red-200 rounded-xl p-3">
                <p className="text-red-600 text-sm">{error}</p>
              </div>
            )}

            <button
              onClick={handleRename}
              disabled={loading || !newName.trim()}
              className="w-full bg-gradient-to-r from-emerald-600 to-teal-600 text-white py-3.5 rounded-xl font-semibold disabled:opacity-50 disabled:cursor-not-allowed hover:shadow-xl transition-all flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Pencil className="w-5 h-5" />
                  Rename File
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
