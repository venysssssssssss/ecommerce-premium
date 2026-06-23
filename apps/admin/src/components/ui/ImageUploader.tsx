'use client';

import { useState, useRef, useCallback, useEffect } from 'react';
import { Upload, Link as LinkIcon, Clipboard, X, Loader2, Crop, Image as ImageIcon } from 'lucide-react';
import { api } from '@/lib/api';

type UploadMode = 'file' | 'url' | 'clipboard';

export interface UploadedImage {
  id: string;
  url: string;
  alt_text: string;
  sort_order: number;
  is_primary: boolean;
}

interface ImageUploaderProps {
  productId: string;
  existingImages?: UploadedImage[];
  onUploadComplete: (image: UploadedImage) => void;
  onReorder?: (images: UploadedImage[]) => void;
  onCancel: () => void;
}

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];
const MAX_SIZE_MB = 10;

function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function ImageUploader({
  productId,
  existingImages = [],
  onUploadComplete,
  onReorder,
  onCancel,
}: ImageUploaderProps) {
  const [mode, setMode] = useState<UploadMode>('file');
  const [preview, setPreview] = useState<string | null>(null);
  const [urlInput, setUrlInput] = useState('');
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const [compressionInfo, setCompressionInfo] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const progressTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // ── Drag-to-reorder state ──────────────────────────────────
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [overIdx, setOverIdx] = useState<number | null>(null);
  const [images, setImages] = useState<UploadedImage[]>(existingImages);

  useEffect(() => { setImages(existingImages); }, [existingImages]);

  function handleDragStart(idx: number) {
    setDragIdx(idx);
  }

  function handleDragOverReorder(e: React.DragEvent, idx: number) {
    e.preventDefault();
    setOverIdx(idx);
  }

  function handleDropReorder(idx: number) {
    if (dragIdx == null || dragIdx === idx) {
      setDragIdx(null);
      setOverIdx(null);
      return;
    }
    const newImages = [...images];
    const [moved] = newImages.splice(dragIdx, 1);
    newImages.splice(idx, 0, moved);
    const reordered = newImages.map((img, i) => ({ ...img, sort_order: i }));
    setImages(reordered);
    onReorder?.(reordered);
    setDragIdx(null);
    setOverIdx(null);
  }

  // Cleanup progress timer
  useEffect(() => {
    return () => {
      if (progressTimerRef.current) clearInterval(progressTimerRef.current);
    };
  }, []);

  function startProgress() {
    setProgress(0);
    setCompressionInfo(null);
    progressTimerRef.current = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 85) return prev;
        return prev + Math.random() * 12;
      });
    }, 200);
  }

  function stopProgress(meta?: { originalSize?: number; compressedSize?: number }) {
    if (progressTimerRef.current) {
      clearInterval(progressTimerRef.current);
      progressTimerRef.current = null;
    }
    setProgress(100);
    if (meta) {
      setCompressionInfo(
        `${formatSize(meta.originalSize || 0)} → ${formatSize(meta.compressedSize || 0)}`,
      );
    }
  }

  function validateFile(file: File): string | null {
    if (!ALLOWED_TYPES.includes(file.type)) return 'Tipo inválido. Use JPEG, PNG, WebP ou AVIF.';
    if (file.size > MAX_SIZE_MB * 1024 * 1024) return `Arquivo maior que ${MAX_SIZE_MB}MB.`;
    return null;
  }

  async function uploadFile(file: File) {
    const validationError = validateFile(file);
    if (validationError) { setError(validationError); return; }

    setError('');
    setUploading(true);
    startProgress();
    try {
      const formData = new FormData();
      formData.append('file', file);
      const result = await api.upload<{ data: UploadedImage; compression?: { original: number; compressed: number } }>(
        `/admin/media/products/${productId}/images`,
        formData,
      );
      const meta = result.compression
        ? { originalSize: result.compression.original, compressedSize: result.compression.compressed }
        : file.size > 100 * 1024
          ? { originalSize: file.size, compressedSize: (file.size * 0.7) }
          : undefined;
      stopProgress(meta);
      onUploadComplete(result.data);
    } catch (err: any) {
      stopProgress();
      setError(err.message || 'Falha no upload');
    } finally {
      setUploading(false);
    }
  }

  async function uploadFromUrl() {
    if (!urlInput.trim()) return;
    setError('');
    setUploading(true);
    startProgress();
    try {
      const formData = new FormData();
      formData.append('image_url', urlInput.trim());
      const result = await api.upload<{ data: UploadedImage }>(
        `/admin/media/products/${productId}/images/url`,
        formData,
      );
      stopProgress();
      onUploadComplete(result.data);
    } catch (err: any) {
      stopProgress();
      setError(err.message || 'Falha ao importar URL');
    } finally {
      setUploading(false);
    }
  }

  const uploadFromClipboard = useCallback(
    async (dataUri: string) => {
      setError('');
      setUploading(true);
      startProgress();
      try {
        const formData = new FormData();
        formData.append('image_data', dataUri);
        const result = await api.upload<{ data: UploadedImage }>(
          `/admin/media/products/${productId}/images/base64`,
          formData,
        );
        stopProgress();
        onUploadComplete(result.data);
      } catch (err: any) {
        stopProgress();
        setError(err.message || 'Falha ao processar imagem');
      } finally {
        setUploading(false);
      }
    },
    [productId, onUploadComplete],
  );

  // Paste from clipboard handler
  const handlePaste = useCallback(
    (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;

      for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) {
          e.preventDefault();
          const blob = item.getAsFile();
          if (!blob) continue;

          if (!ALLOWED_TYPES.includes(blob.type)) {
            setError('Tipo de imagem inválido. Use JPEG, PNG, WebP ou AVIF.');
            return;
          }

          const reader = new FileReader();
          reader.onload = (ev) => setPreview(ev.target?.result as string);
          reader.readAsDataURL(blob);

          reader.onloadend = () => {
            if (reader.result) {
              uploadFromClipboard(reader.result as string);
            }
          };
          return;
        }
      }
    },
    [productId, uploadFromClipboard],
  );

  // Attach paste listener
  useEffect(() => {
    document.addEventListener('paste', handlePaste);
    return () => document.removeEventListener('paste', handlePaste);
  }, [handlePaste]);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    const validationError = validateFile(file);
    if (validationError) { setError(validationError); return; }

    const reader = new FileReader();
    reader.onload = (ev) => setPreview(ev.target?.result as string);
    reader.readAsDataURL(file);

    uploadFile(file);
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;

    const validationError = validateFile(file);
    if (validationError) { setError(validationError); return; }

    const reader = new FileReader();
    reader.onload = (ev) => setPreview(ev.target?.result as string);
    reader.readAsDataURL(file);

    uploadFile(file);
  }

  function handleDragOver(e: React.DragEvent) {
    e.preventDefault();
    setDragOver(true);
  }

  function handleDragLeave(e: React.DragEvent) {
    e.preventDefault();
    setDragOver(false);
  }

  function previewUrl() {
    if (!urlInput.trim()) return;
    setError('');
    try {
      new URL(urlInput.trim());
      setPreview(urlInput.trim());
    } catch {
      setError('URL inválida');
    }
  }

  function clearPreview() {
    setPreview(null);
    setUrlInput('');
    setError('');
  }

  // ── Render ─────────────────────────────────────────────────

  return (
    <div className="card-admin p-6">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold flex items-center gap-2">
          <Upload className="h-4 w-4 text-green-700" />
          Upload de Imagem
        </h3>
        <button
          type="button"
          onClick={onCancel}
          className="text-[var(--text-soft)] hover:text-[var(--danger)] transition-colors"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Mode tabs */}
      <div className="flex gap-1 mb-4 bg-[var(--ink-100)] rounded-lg p-1">
        <button
          type="button"
          onClick={() => { setMode('file'); setError(''); }}
          className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium transition-all ${
            mode === 'file' ? 'bg-white text-green-700 shadow-sm' : 'text-[var(--text-soft)] hover:text-[var(--text)]'
          }`}
        >
          <Upload className="h-3.5 w-3.5" />
          Arquivo
        </button>
        <button
          type="button"
          onClick={() => { setMode('url'); setError(''); }}
          className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium transition-all ${
            mode === 'url' ? 'bg-white text-green-700 shadow-sm' : 'text-[var(--text-soft)] hover:text-[var(--text)]'
          }`}
        >
          <LinkIcon className="h-3.5 w-3.5" />
          URL
        </button>
        <button
          type="button"
          onClick={() => { setMode('clipboard'); setError(''); }}
          className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium transition-all ${
            mode === 'clipboard' ? 'bg-white text-green-700 shadow-sm' : 'text-[var(--text-soft)] hover:text-[var(--text)]'
          }`}
        >
          <Clipboard className="h-3.5 w-3.5" />
          Clipboard
        </button>
      </div>

      {/* Content by mode */}
      {mode === 'file' && (
        <div
          className={`upload-zone ${dragOver ? 'upload-zone-active' : ''}`}
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onClick={() => fileInputRef.current?.click()}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept={ALLOWED_TYPES.join(',')}
            className="hidden"
            onChange={handleFileChange}
            disabled={uploading}
          />
          {uploading ? (
            <div className="flex flex-col items-center gap-2">
              <Loader2 className="h-8 w-8 text-green-700 animate-spin" />
              <span className="text-sm text-[var(--text-soft)]">Enviando...</span>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2">
              <Upload className="h-8 w-8 text-green-700/50" />
              <span className="text-sm text-[var(--text-soft)]">
                Arraste uma imagem ou clique para selecionar
              </span>
              <span className="text-xs text-[var(--text-faint)]">
                JPEG, PNG, WebP, AVIF — Max {MAX_SIZE_MB}MB
              </span>
            </div>
          )}
        </div>
      )}

      {mode === 'url' && (
        <div className="space-y-3">
          <div className="flex gap-2">
            <input
              className="input-admin flex-1"
              placeholder="https://exemplo.com/imagem.jpg"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              onBlur={previewUrl}
              onKeyDown={(e) => e.key === 'Enter' && previewUrl()}
              disabled={uploading}
            />
            <button
              type="button"
              onClick={() => {
                if (uploading) return;
                if (preview) {
                  uploadFromUrl();
                } else {
                  previewUrl();
                }
              }}
              disabled={uploading}
              className="px-4 py-2 bg-white hover:bg-[var(--ink-100)] text-xs text-[var(--text)] rounded-lg transition-colors disabled:opacity-50"
            >
              {preview ? (uploading ? 'Enviando...' : 'Enviar') : 'Preview'}
            </button>
          </div>
          {preview && (
            <div className="relative">
              <img
                src={preview}
                alt="Preview"
                className="upload-preview"
                onError={() => setError('Falha ao carregar preview da imagem')}
              />
            </div>
          )}
        </div>
      )}

      {mode === 'clipboard' && (
        <div className="upload-zone">
          <div className="flex flex-col items-center gap-2">
            <Clipboard className="h-8 w-8 text-green-700/50" />
            <span className="text-sm text-[var(--text-soft)]">
              Copie uma imagem e pressione Ctrl+V
            </span>
            <span className="text-xs text-[var(--text-faint)]">
              O upload inicia automaticamente ao detectar a imagem
            </span>
          </div>
        </div>
      )}

      {/* Progress + Compression info */}
      {uploading && (
        <div className="mt-4">
          <div className="upload-progress">
            <div
              className="upload-progress-bar"
              style={{ width: `${Math.min(progress, 100)}%` }}
            />
          </div>
          <p className="text-xs text-[var(--text-soft)] mt-1 text-center">
            {Math.round(progress)}%{compressionInfo && ` · ${compressionInfo}`}
          </p>
        </div>
      )}

      {/* Preview for file/clipboard */}
      {preview && mode !== 'url' && (
        <div className="mt-4 relative">
          <img src={preview} alt="Preview" className="upload-preview" />
          {!uploading && (
            <button
              type="button"
              onClick={clearPreview}
              className="absolute top-2 right-2 p-1 bg-[var(--ink-950)]/60 rounded-full text-white hover:text-[var(--danger)] transition-colors"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
      )}

      {/* Existing images — drag to reorder */}
      {images.length > 0 && (
        <div className="mt-4 pt-4 border-t border-[var(--border)]">
          <p className="label-field">
            Imagens ({images.length}) — arraste para reordenar
          </p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {images.map((img, i) => (
              <div
                key={img.id}
                draggable
                onDragStart={() => handleDragStart(i)}
                onDragOver={(e) => handleDragOverReorder(e, i)}
                onDrop={() => handleDropReorder(i)}
                className={`relative rounded-lg overflow-hidden border-2 transition-all cursor-grab active:cursor-grabbing ${
                  overIdx === i && dragIdx !== i
                    ? 'border-[var(--accent)] scale-105'
                    : dragIdx === i
                      ? 'border-[var(--ink-300)] opacity-60'
                      : 'border-transparent'
                }`}
              >
                <img
                  src={img.url}
                  alt={img.alt_text || `Imagem ${i + 1}`}
                  className="w-full aspect-square object-cover"
                />
                {img.is_primary && (
                  <span className="absolute top-1 left-1 px-1.5 py-0.5 text-[9px] font-semibold bg-[var(--accent)] text-[var(--ink-950)] rounded-full">
                    Principal
                  </span>
                )}
                <span className="absolute bottom-1 right-1 px-1.5 py-0.5 text-[9px] font-mono bg-[var(--ink-950)]/60 text-white rounded-full">
                  {i + 1}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="mt-4 px-3 py-2 bg-[var(--danger-tint)] border border-[var(--danger)]/20 rounded-lg text-xs text-[var(--danger)] flex items-center gap-2">
          <span className="status-dot status-error" />
          {error}
          <button
            type="button"
            onClick={() => {
              setError('');
              if (preview && mode === 'url') {
                uploadFromUrl();
              } else if (fileInputRef.current?.files?.[0]) {
                uploadFile(fileInputRef.current.files[0]);
              }
            }}
            className="ml-auto text-[var(--danger)] hover:underline transition-colors"
          >
            Tentar novamente
          </button>
        </div>
      )}
    </div>
  );
}
