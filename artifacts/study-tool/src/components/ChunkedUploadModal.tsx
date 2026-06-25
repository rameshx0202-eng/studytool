import { useState, useRef, useCallback } from 'react';
import { Upload, X, Check, Loader2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import type { FileCategory } from '../types';

interface ChunkedUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  classId: number;
  mediumId: number;
  fileTypeId: number;
  fileTypeName: string;
  categories: FileCategory[];
  onUploadSuccess: () => void;
}

const CHUNK_SIZE = 5 * 1024 * 1024;

export default function ChunkedUploadModal({
  isOpen,
  onClose,
  classId,
  mediumId,
  fileTypeId,
  fileTypeName,
  categories,
  onUploadSuccess,
}: ChunkedUploadModalProps) {
  const [selectedCategory, setSelectedCategory] = useState<number | null>(null);
  const [selectedSubject, setSelectedSubject] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [uploadSpeed, setUploadSpeed] = useState('');
  const abortRef = useRef(false);

  const isQuestionPaper = fileTypeName.toLowerCase() === 'question paper';

  const reset = useCallback(() => {
    setFile(null);
    setSelectedCategory(null);
    setSelectedSubject('');
    setSuccess(false);
    setProgress(0);
    setError(null);
    setUploadSpeed('');
    abortRef.current = false;
  }, []);

  const handleClose = useCallback(() => {
    if (uploading) {
      abortRef.current = true;
    }
    reset();
    onClose();
  }, [uploading, onClose, reset]);

  const uploadChunked = async () => {
    if (!file || !selectedSubject || (isQuestionPaper && !selectedCategory)) return;

    setUploading(true);
    setError(null);
    setProgress(0);
    abortRef.current = false;

    const startTime = Date.now();
    let uploadedBytes = 0;

    try {
      const fileExt = file.name.split('.').pop() || 'bin';
      const baseName = `${Date.now()}_${Math.random().toString(36).substring(7)}`;
      const filePath = `study_files/${baseName}.${fileExt}`;

      if (file.size <= CHUNK_SIZE) {
        const { error: uploadError } = await supabase.storage
          .from('study-materials')
          .upload(filePath, file, {
            cacheControl: '3600',
            upsert: false,
          });

        if (uploadError) throw uploadError;
        setProgress(100);
      } else {
        const totalChunks = Math.ceil(file.size / CHUNK_SIZE);

        for (let i = 0; i < totalChunks; i++) {
          if (abortRef.current) {
            throw new Error('Upload cancelled by user');
          }

          const start = i * CHUNK_SIZE;
          const end = Math.min(start + CHUNK_SIZE, file.size);
          const chunk = file.slice(start, end);

          const chunkPath = `study_files/${baseName}_chunk_${i}.${fileExt}`;

          const { error: chunkError } = await supabase.storage
            .from('study-materials')
            .upload(chunkPath, chunk, {
              cacheControl: '3600',
              upsert: false,
            });

          if (chunkError) throw chunkError;

          uploadedBytes += chunk.size;
          const percent = Math.round((uploadedBytes / file.size) * 100);
          setProgress(percent);

          const elapsed = (Date.now() - startTime) / 1000;
          if (elapsed > 0) {
            const speedBps = uploadedBytes / elapsed;
            const speedMBps = (speedBps / (1024 * 1024)).toFixed(1);
            setUploadSpeed(`${speedMBps} MB/s`);
          }
        }
      }

      let subjectId: number;
      const { data: existingSubject, error: subjectQueryError } = await supabase
        .from('subjects')
        .select('id')
        .eq('class_id', classId)
        .eq('medium_id', mediumId)
        .eq('name', selectedSubject)
        .maybeSingle();

      if (subjectQueryError) throw subjectQueryError;

      if (existingSubject) {
        subjectId = existingSubject.id;
      } else {
        const { data: newSubject, error: subjectError } = await supabase
          .from('subjects')
          .insert({ class_id: classId, medium_id: mediumId, name: selectedSubject })
          .select('id')
          .single();

        if (subjectError) throw subjectError;
        subjectId = newSubject.id;
      }

      const { error: dbError } = await supabase.from('study_files').insert({
        subject_id: subjectId,
        file_type_id: fileTypeId,
        file_category_id: isQuestionPaper ? selectedCategory : null,
        file_name: file.name,
        file_path: filePath,
        file_size: file.size,
      });

      if (dbError) throw dbError;

      setProgress(100);
      setSuccess(true);
      setTimeout(() => {
        onUploadSuccess();
        handleClose();
      }, 800);
    } catch (err) {
      console.error('Upload error:', err);
      const message = err instanceof Error ? err.message : JSON.stringify(err);
      setError(message || 'Upload failed. Please try again.');
    } finally {
      setUploading(false);
    }
  };

  const formatFileSize = (bytes: number) => {
    const mb = bytes / (1024 * 1024);
    return mb >= 1 ? `${mb.toFixed(1)} MB` : `${(bytes / 1024).toFixed(1)} KB`;
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center z-50">
      <div className="bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl w-full sm:max-w-lg max-h-[90vh] overflow-y-auto transform transition-all">
        <div className="bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-600 px-5 py-4 sm:px-6 sm:py-5 flex justify-between items-center sticky top-0 z-10">
          <div className="flex items-center gap-3">
            <Upload className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
            <h2 className="text-lg sm:text-xl font-bold text-white">Upload {fileTypeName}</h2>
          </div>
          <button
            onClick={handleClose}
            disabled={uploading}
            className="text-white/80 hover:text-white transition-colors p-1 rounded-full hover:bg-white/20 disabled:opacity-50"
          >
            <X className="w-5 h-5 sm:w-6 sm:h-6" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-5 sm:space-y-6">
          {success ? (
            <div className="flex flex-col items-center py-8 text-emerald-600">
              <div className="w-16 h-16 sm:w-20 sm:h-20 bg-emerald-100 rounded-full flex items-center justify-center mb-4">
                <Check className="w-8 h-8 sm:w-10 sm:h-10" />
              </div>
              <p className="text-base sm:text-lg font-semibold">Upload Successful!</p>
            </div>
          ) : (
            <>
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Subject Name</label>
                <input
                  type="text"
                  value={selectedSubject}
                  onChange={(e) => setSelectedSubject(e.target.value)}
                  placeholder="e.g., Mathematics, English, Physics..."
                  className="w-full px-4 py-3 rounded-xl border-2 border-gray-200 focus:border-emerald-500 focus:outline-none transition-colors text-base"
                  disabled={uploading}
                />
              </div>

              {isQuestionPaper && (
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Select Exam Category</label>
                  <div className="grid grid-cols-2 gap-2">
                    {categories.map((cat) => (
                      <button
                        key={cat.id}
                        onClick={() => setSelectedCategory(cat.id)}
                        disabled={uploading}
                        className={`px-3 py-2.5 sm:px-4 sm:py-3 rounded-xl text-sm font-medium transition-all border-2 disabled:opacity-50 ${
                          selectedCategory === cat.id
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : 'bg-gray-50 text-gray-700 border-gray-200 hover:border-emerald-300 hover:bg-emerald-50'
                        }`}
                      >
                        {cat.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Select File</label>
                <div
                  className={`border-2 border-dashed rounded-2xl p-6 sm:p-8 text-center transition-all cursor-pointer relative ${
                    file ? 'border-emerald-400 bg-emerald-50/30' : 'border-gray-300 hover:border-emerald-500 hover:bg-emerald-50/50'
                  }`}
                >
                  <input
                    type="file"
                    onChange={(e) => setFile(e.target.files?.[0] || null)}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.zip"
                    disabled={uploading}
                  />
                  <div className="flex flex-col items-center">
                    <div className="w-10 h-10 sm:w-12 sm:h-12 bg-gray-100 rounded-full flex items-center justify-center mb-3">
                      <Upload className="w-5 h-5 sm:w-6 sm:h-6 text-gray-400" />
                    </div>
                    {file ? (
                      <div className="text-center">
                        <p className="text-sm text-emerald-600 font-medium">{file.name}</p>
                        <p className="text-xs text-gray-400 mt-1">
                          {formatFileSize(file.size)}
                          {file.size > CHUNK_SIZE && (
                            <span className="ml-1 text-emerald-500 font-medium">(chunked)</span>
                          )}
                        </p>
                      </div>
                    ) : (
                      <>
                        <p className="text-sm text-gray-600 font-medium">Tap to browse files</p>
                        <p className="text-xs text-gray-400 mt-1">PDF, DOC, Images, ZIP supported</p>
                        <p className="text-xs text-emerald-500 mt-1 font-medium">Large files supported (chunked upload)</p>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {uploading && (
                <div className="space-y-2">
                  <div className="flex justify-between text-sm text-gray-600">
                    <span>Uploading...</span>
                    <span>{progress}%</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2.5 overflow-hidden">
                    <div
                      className="bg-gradient-to-r from-emerald-500 to-teal-500 h-full rounded-full transition-all duration-300 ease-out"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                  {uploadSpeed && (
                    <p className="text-xs text-gray-500 text-right">{uploadSpeed}</p>
                  )}
                </div>
              )}

              {error && (
                <div className="bg-red-50 border border-red-200 rounded-xl p-3">
                  <p className="text-red-600 text-sm">{error}</p>
                </div>
              )}

              <button
                onClick={uploadChunked}
                disabled={!file || !selectedSubject || (isQuestionPaper && !selectedCategory) || uploading}
                className="w-full bg-gradient-to-r from-emerald-600 to-teal-600 text-white py-3.5 sm:py-4 rounded-xl font-semibold disabled:opacity-50 disabled:cursor-not-allowed hover:shadow-xl transition-all flex items-center justify-center gap-2 text-base"
              >
                {uploading ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Uploading... {progress}%
                  </>
                ) : (
                  <>
                    <Upload className="w-5 h-5" />
                    Upload {fileTypeName}
                  </>
                )}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
