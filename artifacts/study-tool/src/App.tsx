import { useEffect, useState, useCallback } from 'react';
import {
  BookOpen, FileText, GraduationCap, Upload, Download, ChevronLeft, X, Check, Loader2,
  FileQuestion, NotebookText, FolderOpen, Trash2, Shield, LogOut, Eye, Pencil, Search
} from 'lucide-react';
import { supabase } from './lib/supabase';
import type { Class, Medium, FileCategory, FileType, StudyFile } from './types';
import ChunkedUploadModal from './components/ChunkedUploadModal';
import RenameModal from './components/RenameModal';

type View = 'classes' | 'mediums' | 'fileTypes' | 'files';

function AdminLoginModal({ isOpen, onClose, onLogin }: { isOpen: boolean; onClose: () => void; onLogin: () => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogin = async () => {
    if (!email || !password) return;
    setLoading(true);
    setError(null);

    try {
      const { error: authError } = await supabase.auth.signInWithPassword({ email, password });
      if (authError) throw authError;
      onLogin();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center z-50">
      <div className="bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl w-full sm:max-w-md p-6 sm:p-8">
        <div className="flex justify-between items-center mb-6">
          <div className="flex items-center gap-3">
            <Shield className="w-6 h-6 text-emerald-600" />
            <h2 className="text-xl font-bold text-gray-800">Admin Login</h2>
          </div>
          <button onClick={onClose} className="p-1 rounded-full hover:bg-gray-100">
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@example.com"
              className="w-full px-4 py-3 rounded-xl border-2 border-gray-200 focus:border-emerald-500 focus:outline-none transition-colors text-base"
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleLogin()}
              placeholder="Enter password"
              className="w-full px-4 py-3 rounded-xl border-2 border-gray-200 focus:border-emerald-500 focus:outline-none transition-colors text-base"
            />
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-3">
              <p className="text-red-600 text-sm">{error}</p>
            </div>
          )}

          <button
            onClick={handleLogin}
            disabled={loading || !email || !password}
            className="w-full bg-gradient-to-r from-emerald-600 to-teal-600 text-white py-3.5 rounded-xl font-semibold disabled:opacity-50 disabled:cursor-not-allowed hover:shadow-xl transition-all flex items-center justify-center gap-2"
          >
            {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Shield className="w-5 h-5" />}
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [view, setView] = useState<View>('classes');
  const [selectedClass, setSelectedClass] = useState<Class | null>(null);
  const [selectedMedium, setSelectedMedium] = useState<Medium | null>(null);
  const [selectedFileType, setSelectedFileType] = useState<FileType | null>(null);

  const [classes, setClasses] = useState<Class[]>([]);
  const [mediums, setMediums] = useState<Medium[]>([]);
  const [categories, setCategories] = useState<FileCategory[]>([]);
  const [fileTypes, setFileTypes] = useState<FileType[]>([]);
  const [studyFiles, setStudyFiles] = useState<StudyFile[]>([]);

  const [loading, setLoading] = useState(true);
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [deleting, setDeleting] = useState<number | null>(null);
  const [downloading, setDownloading] = useState<number | null>(null);

  const [searchQuery, setSearchQuery] = useState('');

  const [renameModalOpen, setRenameModalOpen] = useState(false);
  const [renamingFile, setRenamingFile] = useState<StudyFile | null>(null);

  useEffect(() => {
    fetchInitialData();
    supabase.auth.getSession().then(({ data }) => {
      setIsAdmin(!!data.session);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setIsAdmin(!!session);
    });
    return () => subscription.unsubscribe();
  }, []);

  const fetchInitialData = async () => {
    setLoading(true);
    try {
      const [classesRes, mediumsRes, categoriesRes, typesRes] = await Promise.all([
        supabase.from('classes').select('*').order('display_order'),
        supabase.from('mediums').select('*').order('display_order'),
        supabase.from('file_categories').select('*').order('display_order'),
        supabase.from('file_types').select('*').order('display_order')
      ]);

      setClasses(classesRes.data || []);
      setMediums(mediumsRes.data || []);
      setCategories(categoriesRes.data || []);
      setFileTypes(typesRes.data || []);
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchFiles = useCallback(async () => {
    if (!selectedClass || !selectedMedium || !selectedFileType) return;

    setLoading(true);
    try {
      const { data: subjects } = await supabase
        .from('subjects')
        .select('id, name')
        .eq('class_id', selectedClass.id)
        .eq('medium_id', selectedMedium.id);

      if (subjects && subjects.length > 0) {
        const subjectIds = subjects.map(s => s.id);
        const { data: files, error: filesError } = await supabase
          .from('study_files')
          .select('*')
          .eq('file_type_id', selectedFileType.id)
          .in('subject_id', subjectIds);

        if (filesError) console.error('Error fetching files:', filesError);

        const subjectMap = new Map(subjects.map(s => [s.id, s.name]));
        const enriched = (files || []).map(f => ({
          ...f,
          subject_name: subjectMap.get(f.subject_id) || 'Unknown'
        })) as (StudyFile & { subject_name: string })[];

        setStudyFiles(enriched);
      } else {
        setStudyFiles([]);
      }
    } catch (error) {
      console.error('Error fetching files:', error);
    } finally {
      setLoading(false);
    }
  }, [selectedClass, selectedMedium, selectedFileType]);

  useEffect(() => {
    if (view === 'files' && selectedClass && selectedMedium && selectedFileType) {
      fetchFiles();
    }
  }, [view, selectedClass, selectedMedium, selectedFileType, fetchFiles]);

  const handleClassSelect = (cls: Class) => {
    setSelectedClass(cls);
    setView('mediums');
  };

  const handleMediumSelect = (medium: Medium) => {
    setSelectedMedium(medium);
    setView('fileTypes');
  };

  const handleFileTypeSelect = (type: FileType) => {
    setSelectedFileType(type);
    setView('files');
  };

  const handleBack = () => {
    if (view === 'mediums') {
      setSelectedClass(null);
      setView('classes');
    } else if (view === 'fileTypes') {
      setSelectedMedium(null);
      setView('mediums');
    } else if (view === 'files') {
      setSelectedFileType(null);
      setStudyFiles([]);
      setSearchQuery('');
      setView('fileTypes');
    }
  };

  const handleDownload = async (file: StudyFile) => {
    setDownloading(file.id);
    try {
      const pathParts = file.file_path.split('/');
      const folder = pathParts.slice(0, -1).join('/') || 'study_files';
      const fileName = pathParts[pathParts.length - 1];
      const nameWithoutExt = fileName.includes('.') ? fileName.split('.').slice(0, -1).join('.') : fileName;

      console.log('[Download] file_path:', file.file_path, 'folder:', folder, 'nameWithoutExt:', nameWithoutExt);

      // Step 1: try direct download (works for small/non-chunked files)
      const { data: directBlob, error: directError } = await supabase.storage
        .from('study-materials')
        .download(file.file_path);

      console.log('[Download] step1 direct:', directError ? directError.message : 'OK');

      if (!directError && directBlob) {
        const blobUrl = URL.createObjectURL(directBlob);
        const a = document.createElement('a');
        a.href = blobUrl;
        a.download = file.file_name;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(blobUrl);
        return;
      }

      // Step 2: file not found directly — may be chunked. Search for chunks.
      const { data: listData, error: listError } = await supabase.storage
        .from('study-materials')
        .list(folder, { search: nameWithoutExt });

      console.log('[Download] step2 list:', listError ? listError.message : `found ${listData?.length ?? 0} items`, listData?.map(f => f.name));

      if (listError || !listData || listData.length === 0) {
        throw new Error(`File not found in storage. Path tried: ${file.file_path}`);
      }

      const chunks = listData
        .filter(f => f.name.includes('_chunk_'))
        .sort((a, b) => {
          const ai = parseInt(a.name.match(/_chunk_(\d+)/)?.[1] ?? '0');
          const bi = parseInt(b.name.match(/_chunk_(\d+)/)?.[1] ?? '0');
          return ai - bi;
        });

      console.log('[Download] chunks found:', chunks.map(c => c.name));

      if (chunks.length === 0) throw new Error('No chunks found for this file');

      // Step 3: download each chunk and combine
      const blobs: Blob[] = [];
      for (const chunk of chunks) {
        const { data: chunkBlob, error: chunkErr } = await supabase.storage
          .from('study-materials')
          .download(`${folder}/${chunk.name}`);
        console.log('[Download] chunk', chunk.name, chunkErr ? chunkErr.message : 'OK');
        if (chunkErr || !chunkBlob) throw chunkErr ?? new Error(`Failed to download chunk: ${chunk.name}`);
        blobs.push(chunkBlob);
      }

      const combined = new Blob(blobs);
      const blobUrl = URL.createObjectURL(combined);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = file.file_name;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(blobUrl);
    } catch (err) {
      console.error('Download error:', err);
      alert('Download failed. Please try again.');
    } finally {
      setDownloading(null);
    }
  };

  const handleView = async (file: StudyFile) => {
    try {
      const isChunked = file.file_path.includes('_chunk_');
      let targetPath = file.file_path;

      if (isChunked) {
        const { data: baseData } = await supabase.storage
          .from('study-materials')
          .list('study_files', { search: file.file_path.split('/').pop()?.replace(/_chunk_\d+/, '') || '' });

        if (baseData && baseData.length > 0) {
          const match = baseData.find(f => !f.name.includes('_chunk_'));
          if (match) {
            targetPath = `study_files/${match.name}`;
          }
        }
      }

      const { data } = await supabase.storage
        .from('study-materials')
        .createSignedUrl(targetPath, 3600);

      if (data?.signedUrl) {
        const viewUrl = new URL(data.signedUrl);
        viewUrl.searchParams.set('response-content-disposition', 'inline');
        window.open(viewUrl.toString(), '_blank');
      } else {
        alert('Unable to generate view link. Please try downloading instead.');
      }
    } catch (err) {
      console.error('View error:', err);
      alert('Error opening file. Please try downloading instead.');
    }
  };

  const handleDelete = async (file: StudyFile) => {
    if (!confirm(`Delete "${file.file_name}"? This cannot be undone.`)) return;

    setDeleting(file.id);
    try {
      await supabase.storage
        .from('study-materials')
        .remove([file.file_path]);

      const { error } = await supabase
        .from('study_files')
        .delete()
        .eq('id', file.id);

      if (error) throw error;

      setStudyFiles(prev => prev.filter(f => f.id !== file.id));
    } catch (err) {
      console.error('Delete error:', err);
      alert('Failed to delete file.');
    } finally {
      setDeleting(null);
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setIsAdmin(false);
  };

  const handleRenameClick = (file: StudyFile) => {
    setRenamingFile(file);
    setRenameModalOpen(true);
  };

  const formatFileSize = (bytes: number | null) => {
    if (!bytes) return '';
    const mb = bytes / (1024 * 1024);
    return mb >= 1 ? `${mb.toFixed(1)} MB` : `${(bytes / 1024).toFixed(1)} KB`;
  };

  const isQuestionPaper = selectedFileType?.name.toLowerCase() === 'question paper';

  const getFileTypeIcon = (typeName: string) => {
    switch (typeName.toLowerCase()) {
      case 'e-book':
        return <BookOpen className="w-8 h-8 text-white" />;
      case 'guide':
        return <NotebookText className="w-8 h-8 text-white" />;
      case 'question paper':
        return <FileQuestion className="w-8 h-8 text-white" />;
      default:
        return <FileText className="w-8 h-8 text-white" />;
    }
  };

  const filteredFiles = useCallback(() => {
    if (!searchQuery.trim()) return studyFiles;
    const q = searchQuery.toLowerCase();
    return studyFiles.filter((f) => {
      const subjectName = (f as StudyFile & { subject_name: string }).subject_name || '';
      return f.file_name.toLowerCase().includes(q) || subjectName.toLowerCase().includes(q);
    });
  }, [studyFiles, searchQuery]);

  const filesBySubject = () => {
    const map = new Map<string, StudyFile[]>();
    filteredFiles().forEach((f) => {
      const name = (f as StudyFile & { subject_name: string }).subject_name || 'Unknown';
      if (!map.has(name)) map.set(name, []);
      map.get(name)!.push(f);
    });
    return map;
  };

  const filesByCategory = () => {
    const map = new Map<number, { name: string; files: StudyFile[] }>();
    categories.forEach((cat) => {
      const catFiles = filteredFiles().filter((f) => f.file_category_id === cat.id);
      if (catFiles.length > 0) {
        map.set(cat.id, { name: cat.name, files: catFiles });
      }
    });
    return map;
  };

  const renderFileRow = (file: StudyFile) => (
    <div key={file.id} className="flex items-center justify-between p-3 sm:p-4 hover:bg-emerald-50/50 transition-colors">
      <div className="flex items-center gap-3 sm:gap-4 min-w-0 flex-1">
        <div className={`w-10 h-10 sm:w-12 sm:h-12 rounded-lg sm:rounded-xl flex items-center justify-center shrink-0 ${
          isQuestionPaper ? 'bg-rose-100' : selectedFileType?.name.toLowerCase() === 'e-book' ? 'bg-sky-100' : 'bg-amber-100'
        }`}>
          {isQuestionPaper
            ? <FileText className="w-5 h-5 sm:w-6 sm:h-6 text-rose-600" />
            : selectedFileType?.name.toLowerCase() === 'e-book'
              ? <BookOpen className="w-5 h-5 sm:w-6 sm:h-6 text-sky-600" />
              : <NotebookText className="w-5 h-5 sm:w-6 sm:h-6 text-amber-600" />
          }
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-medium text-gray-800 text-sm sm:text-base truncate">{file.file_name}</p>
          <p className="text-xs sm:text-sm text-gray-500">
            {(file as StudyFile & { subject_name: string }).subject_name}
            {' · '}{formatFileSize(file.file_size)}
            {' · '}{new Date(file.uploaded_at).toLocaleDateString()}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-1 sm:gap-2 shrink-0">
        <button
          onClick={() => handleView(file)}
          className="p-2 sm:p-2.5 text-blue-600 hover:bg-blue-50 rounded-lg sm:rounded-xl transition-colors"
          title="View"
        >
          <Eye className="w-4 h-4 sm:w-5 sm:h-5" />
        </button>
        <button
          onClick={() => handleDownload(file)}
          disabled={downloading === file.id}
          className="p-2 sm:p-2.5 text-emerald-600 hover:bg-emerald-100 rounded-lg sm:rounded-xl transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
          title={downloading === file.id ? 'Downloading...' : 'Download'}
        >
          {downloading === file.id
            ? <Loader2 className="w-4 h-4 sm:w-5 sm:h-5 animate-spin" />
            : <Download className="w-4 h-4 sm:w-5 sm:h-5" />
          }
        </button>
        {isAdmin && (
          <>
            <button
              onClick={() => handleRenameClick(file)}
              className="p-2 sm:p-2.5 text-amber-600 hover:bg-amber-50 rounded-lg sm:rounded-xl transition-colors"
              title="Rename"
            >
              <Pencil className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
            <button
              onClick={() => handleDelete(file)}
              disabled={deleting === file.id}
              className="p-2 sm:p-2.5 text-red-500 hover:bg-red-50 rounded-lg sm:rounded-xl transition-colors disabled:opacity-50"
              title="Delete"
            >
              {deleting === file.id ? <Loader2 className="w-4 h-4 sm:w-5 sm:h-5 animate-spin" /> : <Trash2 className="w-4 h-4 sm:w-5 sm:h-5" />}
            </button>
          </>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-emerald-50">
      <header className="bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-600 shadow-xl sticky top-0 z-40">
        <div className="max-w-6xl mx-auto px-3 sm:px-4 py-3 sm:py-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 sm:gap-4">
              {view !== 'classes' && (
                <button
                  onClick={handleBack}
                  className="text-white/80 hover:text-white transition-colors p-1.5 sm:p-2 rounded-lg sm:rounded-xl hover:bg-white/10"
                >
                  <ChevronLeft className="w-5 h-5 sm:w-6 sm:h-6" />
                </button>
              )}
              <div className="flex items-center gap-2 sm:gap-3">
                <div className="w-8 h-8 sm:w-10 sm:h-10 bg-white/20 rounded-lg sm:rounded-xl flex items-center justify-center backdrop-blur-sm">
                  <GraduationCap className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
                </div>
                <div>
                  <h1 className="text-lg sm:text-2xl font-bold text-white">Study Tool</h1>
                  <p className="text-white/70 text-xs sm:text-sm hidden sm:block">Tamil Nadu State Board</p>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2 sm:gap-3">
              {view !== 'classes' && (
                <div className="hidden md:flex items-center gap-2 text-white/80 text-sm">
                  <span>{selectedClass?.name}</span>
                  {selectedMedium && <><span className="mx-1">/</span><span>{selectedMedium?.name} Medium</span></>}
                  {selectedFileType && <><span className="mx-1">/</span><span>{selectedFileType?.name}</span></>}
                </div>
              )}
              {isAdmin ? (
                <button
                  onClick={handleLogout}
                  className="flex items-center gap-1.5 text-white/80 hover:text-white bg-white/10 hover:bg-white/20 px-3 py-1.5 sm:px-4 sm:py-2 rounded-lg sm:rounded-xl text-xs sm:text-sm font-medium transition-all"
                >
                  <LogOut className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  <span className="hidden sm:inline">Admin</span>
                </button>
              ) : (
                <button
                  onClick={() => setAdminModalOpen(true)}
                  className="flex items-center gap-1.5 text-white/60 hover:text-white/80 bg-white/5 hover:bg-white/10 px-3 py-1.5 sm:px-4 sm:py-2 rounded-lg sm:rounded-xl text-xs sm:text-sm font-medium transition-all"
                >
                  <Shield className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  <span className="hidden sm:inline">Admin</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-3 sm:px-4 py-6 sm:py-8">
        <div className="text-center mb-6 sm:mb-10">
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold text-gray-800 mb-2 sm:mb-3">
            {view === 'classes' && 'Tamil Nadu State Board'}
            {view === 'mediums' && `${selectedClass?.name} Standard`}
            {view === 'fileTypes' && `${selectedClass?.name} - ${selectedMedium?.name} Medium`}
            {view === 'files' && selectedFileType?.name}
          </h2>
          <p className="text-gray-600 text-sm sm:text-lg">
            {view === 'classes' && 'Select your class to access study materials'}
            {view === 'mediums' && 'Choose your preferred medium of instruction'}
            {view === 'fileTypes' && 'Select the type of study material'}
            {view === 'files' && `${selectedClass?.name} ${selectedMedium?.name} Medium`}
          </p>
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-16 sm:py-20">
            <Loader2 className="w-10 h-10 sm:w-12 sm:h-12 text-emerald-600 animate-spin mb-4" />
            <p className="text-gray-500 text-sm sm:text-base">Loading...</p>
          </div>
        ) : (
          <>
            {view === 'classes' && (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-6 max-w-5xl mx-auto">
                {classes.map((cls) => (
                  <button
                    key={cls.id}
                    onClick={() => handleClassSelect(cls)}
                    className="group relative bg-white rounded-2xl sm:rounded-3xl shadow-md sm:shadow-lg hover:shadow-2xl transition-all duration-300 overflow-hidden border border-gray-100 hover:border-emerald-200 active:scale-95"
                  >
                    <div className="absolute inset-0 bg-gradient-to-br from-emerald-500/5 to-teal-500/5 opacity-0 group-hover:opacity-100 transition-opacity" />
                    <div className="relative p-4 sm:p-6 md:p-8">
                      <div className="w-12 h-12 sm:w-14 sm:h-14 md:w-16 md:h-16 bg-gradient-to-br from-emerald-500 to-teal-500 rounded-xl sm:rounded-2xl flex items-center justify-center mx-auto mb-3 sm:mb-4 md:mb-5 shadow-lg group-hover:scale-110 transition-transform duration-300">
                        <BookOpen className="w-6 h-6 sm:w-7 sm:h-7 md:w-8 md:h-8 text-white" />
                      </div>
                      <h3 className="text-xl sm:text-2xl md:text-3xl font-bold text-gray-800 mb-0.5 sm:mb-1">{cls.name}</h3>
                      <p className="text-gray-500 text-xs sm:text-sm">Standard</p>
                      <div className="mt-2 sm:mt-3 inline-flex items-center gap-1 text-emerald-600 font-medium text-xs sm:text-sm opacity-0 group-hover:opacity-100 transition-opacity">
                        <span>Explore</span>
                        <ChevronLeft className="w-3 h-3 rotate-180" />
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}

            {view === 'mediums' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-8 max-w-2xl mx-auto">
                {mediums.map((med) => (
                  <button
                    key={med.id}
                    onClick={() => handleMediumSelect(med)}
                    className="group relative bg-white rounded-2xl sm:rounded-3xl shadow-lg hover:shadow-2xl transition-all duration-300 overflow-hidden border border-gray-100 active:scale-95"
                  >
                    <div className={`h-2 sm:h-3 ${
                      med.name === 'English'
                        ? 'bg-gradient-to-r from-blue-500 to-indigo-500'
                        : 'bg-gradient-to-r from-orange-500 to-red-500'
                    }`} />
                    <div className="p-6 sm:p-10">
                      <div className={`w-16 h-16 sm:w-20 sm:h-20 rounded-xl sm:rounded-2xl flex items-center justify-center mx-auto mb-4 sm:mb-6 shadow-lg group-hover:scale-110 transition-transform duration-300 ${
                        med.name === 'English'
                          ? 'bg-gradient-to-br from-blue-500 to-indigo-500'
                          : 'bg-gradient-to-br from-orange-500 to-red-500'
                      }`}>
                        <FileText className="w-8 h-8 sm:w-10 sm:h-10 text-white" />
                      </div>
                      <h3 className="text-2xl sm:text-3xl font-bold text-gray-800 mb-1 sm:mb-2">{med.name}</h3>
                      <p className="text-gray-500 text-sm sm:text-base">Medium</p>
                    </div>
                  </button>
                ))}
              </div>
            )}

            {view === 'fileTypes' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6 max-w-4xl mx-auto">
                {fileTypes.map((type) => (
                  <button
                    key={type.id}
                    onClick={() => handleFileTypeSelect(type)}
                    className="group relative bg-white rounded-2xl sm:rounded-3xl shadow-lg hover:shadow-2xl transition-all duration-300 overflow-hidden border border-gray-100 active:scale-95"
                  >
                    <div className="p-6 sm:p-8">
                      <div className={`w-14 h-14 sm:w-16 sm:h-16 rounded-xl sm:rounded-2xl flex items-center justify-center mx-auto mb-4 sm:mb-5 shadow-lg group-hover:scale-110 transition-transform duration-300 ${
                        type.name.toLowerCase() === 'e-book'
                          ? 'bg-gradient-to-br from-sky-500 to-blue-500'
                          : type.name.toLowerCase() === 'guide'
                            ? 'bg-gradient-to-br from-amber-500 to-orange-500'
                            : 'bg-gradient-to-br from-rose-500 to-pink-500'
                      }`}>
                        {getFileTypeIcon(type.name)}
                      </div>
                      <h3 className="text-xl sm:text-2xl font-bold text-gray-800 mb-1">{type.name}</h3>
                      <div className="mt-3 inline-flex items-center gap-1 text-emerald-600 font-medium text-sm opacity-0 group-hover:opacity-100 transition-opacity">
                        <FolderOpen className="w-4 h-4" />
                        <span>Browse</span>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}

            {view === 'files' && (
              <div className="max-w-4xl mx-auto">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 mb-4 sm:mb-6">
                  <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 sm:w-5 sm:h-5 text-gray-400" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search files or subjects..."
                      className="w-full pl-9 sm:pl-10 pr-4 py-2.5 sm:py-3 rounded-xl border-2 border-gray-200 focus:border-emerald-500 focus:outline-none transition-colors text-sm sm:text-base"
                    />
                  </div>
                  {isAdmin && selectedClass && selectedMedium && selectedFileType && (
                    <button
                      onClick={() => setUploadModalOpen(true)}
                      className="flex items-center justify-center gap-2 bg-gradient-to-r from-emerald-600 to-teal-600 text-white px-4 sm:px-6 py-2.5 sm:py-3 rounded-xl font-semibold hover:shadow-lg transition-all text-sm sm:text-base whitespace-nowrap"
                    >
                      <Upload className="w-4 h-4 sm:w-5 sm:h-5" />
                      Upload
                    </button>
                  )}
                </div>

                {filteredFiles().length === 0 ? (
                  <div className="text-center py-12 sm:py-16">
                    <div className="w-16 h-16 sm:w-20 sm:h-20 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                      <FileText className="w-8 h-8 sm:w-10 sm:h-10 text-gray-400" />
                    </div>
                    <p className="text-gray-500 font-medium text-sm sm:text-base">
                      {searchQuery ? 'No files match your search' : 'No files available yet'}
                    </p>
                    {isAdmin && !searchQuery && (
                      <p className="text-gray-400 text-xs sm:text-sm mt-1">Upload files using the button above</p>
                    )}
                  </div>
                ) : isQuestionPaper ? (
                  <div className="space-y-4 sm:space-y-6">
                    {Array.from(filesByCategory().entries()).map(([catId, { name, files }]) => (
                      <div key={catId} className="bg-white rounded-2xl sm:rounded-3xl shadow-md sm:shadow-lg overflow-hidden border border-gray-100">
                        <div className="bg-gradient-to-r from-rose-500 to-pink-500 px-4 sm:px-6 py-3 sm:py-4">
                          <h3 className="text-base sm:text-lg font-bold text-white">{name}</h3>
                          <p className="text-white/70 text-xs sm:text-sm">{files.length} file{files.length !== 1 ? 's' : ''}</p>
                        </div>
                        <div className="divide-y divide-gray-100">
                          {files.map(renderFileRow)}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="space-y-4 sm:space-y-6">
                    {Array.from(filesBySubject().entries()).map(([subjectName, files]) => (
                      <div key={subjectName} className="bg-white rounded-2xl sm:rounded-3xl shadow-md sm:shadow-lg overflow-hidden border border-gray-100">
                        <div className={`px-4 sm:px-6 py-3 sm:py-4 bg-gradient-to-r ${
                          selectedFileType?.name.toLowerCase() === 'e-book'
                            ? 'from-sky-500 to-blue-500'
                            : 'from-amber-500 to-orange-500'
                        }`}>
                          <h3 className="text-base sm:text-lg font-bold text-white">{subjectName}</h3>
                          <p className="text-white/70 text-xs sm:text-sm">{files.length} file{files.length !== 1 ? 's' : ''}</p>
                        </div>
                        <div className="divide-y divide-gray-100">
                          {files.map(renderFileRow)}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </main>

      {selectedClass && selectedMedium && selectedFileType && (
        <ChunkedUploadModal
          isOpen={uploadModalOpen}
          onClose={() => setUploadModalOpen(false)}
          classId={selectedClass.id}
          mediumId={selectedMedium.id}
          fileTypeId={selectedFileType.id}
          fileTypeName={selectedFileType.name}
          categories={categories}
          onUploadSuccess={fetchFiles}
        />
      )}

      <RenameModal
        isOpen={renameModalOpen}
        onClose={() => setRenameModalOpen(false)}
        file={renamingFile}
        onRenameSuccess={fetchFiles}
      />

      <AdminLoginModal
        isOpen={adminModalOpen}
        onClose={() => setAdminModalOpen(false)}
        onLogin={() => setIsAdmin(true)}
      />
    </div>
  );
}
