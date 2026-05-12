'use client';

import { useState, useRef, useCallback, useEffect } from 'react';
import { Upload, Link as LinkIcon, Clipboard, X, Loader2 } from 'lucide-react';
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
  onUploadComplete: (image: UploadedImage) => void;
  onCancel: () => void;
}

export default function ImageUploader({ productId, onUploadComplete, onCancel }: ImageUploaderProps) {
  const [mode, setMode] = useState<UploadMode>('file');
  const [preview, setPreview] = useState<string | null>(null);
  const [urlInput, setUrlInput] = useState('');
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const progressTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Cleanup progress timer
  useEffect(() => {
    return () => {
      if (progressTimerRef.current) clearInterval(progressTimerRef.current);
    };
  }, []);

  function startProgress() {
    setProgress(0);
    progressTimerRef.current = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 90) return prev;
        return prev + Math.random() * 15;
      });
    }, 200);
  }

  function stopProgress() {
    if (progressTimerRef.current) {
      clearInterval(progressTimerRef.current);
      progressTimerRef.current = null;
    }
    setProgress(100);
  }

  async function uploadFile(file: File) {
    setError('');
    setUploading(true);
    startProgress();
    try {
      const formData = new FormData();
      formData.append('file', file);
      const result = await api.upload<{ data: UploadedImage }>(`/admin/media/products/${productId}/images`, formData);
      stopProgress();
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
      const result = await api.upload<{ data: UploadedImage }>(`/admin/media/products/${productId}/images/url`, formData);
      stopProgress();
      onUploadComplete(result.data);
    } catch (err: any) {
      stopProgress();
      setError(err.message || 'Falha ao importar URL');
    } finally {
      setUploading(false);
    }
  }

  const uploadFromClipboard = useCallback(async (dataUri: string) => {
    setError('');
    setUploading(true);
    startProgress();
    try {
      const formData = new FormData();
      formData.append('image_data', dataUri);
      const result = await api.upload<{ data: UploadedImage }>(`/admin/media/products/${productId}/images/base64`, formData);
      stopProgress();
      onUploadComplete(result.data);
    } catch (err: any) {
      stopProgress();
      setError(err.message || 'Falha ao processar imagem');
    } finally {
      setUploading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productId, onUploadComplete]);

  // Paste from clipboard handler
  const handlePaste = useCallback((e: ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items) return;

    for (const item of Array.from(items)) {
      if (item.type.startsWith('image/')) {
        e.preventDefault();
        const blob = item.getAsFile();
        if (!blob) continue;

        const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];
        if (!allowedTypes.includes(blob.type)) {
          setError('Tipo de imagem invalido. Use JPEG, PNG, WebP ou AVIF.');
          return;
        }

        const reader = new FileReader();
        reader.onload = (ev) => setPreview(ev.target?.result as string);
        reader.readAsDataURL(blob);

        // wait for reader to load then upload
        reader.onloadend = () => {
          if (reader.result) {
            uploadFromClipboard(reader.result as string);
          }
        };
        return;
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productId, uploadFromClipboard]);

  // Attach paste listener
  useEffect(() => {
    document.addEventListener('paste', handlePaste);
    return () => document.removeEventListener('paste', handlePaste);
  }, [handlePaste]);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate type
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];
    if (!allowedTypes.includes(file.type)) {
      setError('Tipo de imagem invalido. Use JPEG, PNG, WebP ou AVIF.');
      return;
    }

    // Set preview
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

    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];
    if (!allowedTypes.includes(file.type)) {
      setError('Tipo de imagem invalido. Use JPEG, PNG, WebP ou AVIF.');
      return;
    }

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
    // Basic URL validation
    try {
      new URL(urlInput.trim());
      setPreview(urlInput.trim());
    } catch {
      setError('URL invalida');
    }
  }

  function clearPreview() {
    setPreview(null);
    setUrlInput('');
    setError('');
  }

  return (
    <div className="card-admin p-6">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold flex items-center gap-2">
          <Upload className="h-4 w-4 text-gold" />
          Upload de Imagem
        </h3>
        <button
          type="button"
          onClick={onCancel}
          className="text-premium-muted hover:text-red-400 transition-colors"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Mode tabs */}
      <div className="flex gap-1 mb-4 bg-surface-dark rounded-lg p-1">
        <button
          type="button"
          onClick={() => { setMode('file'); setError(''); }}
          className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium transition-all ${
            mode === 'file' ? 'bg-surface-elevated text-gold' : 'text-premium-muted hover:text-premium-text'
          }`}
        >
          <Upload className="h-3.5 w-3.5" />
          Arquivo
        </button>
        <button
          type="button"
          onClick={() => { setMode('url'); setError(''); }}
          className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium transition-all ${
            mode === 'url' ? 'bg-surface-elevated text-gold' : 'text-premium-muted hover:text-premium-text'
          }`}
        >
          <LinkIcon className="h-3.5 w-3.5" />
          URL
        </button>
        <button
          type="button"
          onClick={() => { setMode('clipboard'); setError(''); }}
          className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium transition-all ${
            mode === 'clipboard' ? 'bg-surface-elevated text-gold' : 'text-premium-muted hover:text-premium-text'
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
            accept="image/jpeg,image/png,image/webp,image/avif"
            className="hidden"
            onChange={handleFileChange}
            disabled={uploading}
          />
          {uploading ? (
            <div className="flex flex-col items-center gap-2">
              <Loader2 className="h-8 w-8 text-gold animate-spin" />
              <span className="text-sm text-premium-muted">Enviando...</span>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2">
              <Upload className="h-8 w-8 text-gold/50" />
              <span className="text-sm text-premium-muted">
                Arraste uma imagem ou clique para selecionar
              </span>
              <span className="text-xs text-premium-muted/50">
                JPEG, PNG, WebP, AVIF - Max 10MB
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
              className="px-4 py-2 bg-surface-elevated hover:bg-border text-xs text-premium-text rounded-lg transition-colors disabled:opacity-50"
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
        <div className="upload-zone" onClick={() => {
          // Trigger paste prompt or show instructions to use Ctrl+V
        }}>
          <div className="flex flex-col items-center gap-2">
            <Clipboard className="h-8 w-8 text-gold/50" />
            <span className="text-sm text-premium-muted">
              Copie uma imagem e pressione Ctrl+V
            </span>
            <span className="text-xs text-premium-muted/50">
              O upload inicia automaticamente ao detectar a imagem
            </span>
          </div>
        </div>
      )}

      {/* Progress bar */}
      {uploading && (
        <div className="mt-4">
          <div className="upload-progress">
            <div
              className="upload-progress-bar"
              style={{ width: `${Math.min(progress, 100)}%` }}
            />
          </div>
          <p className="text-xs text-premium-muted mt-1 text-center">
            {Math.round(progress)}%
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
              className="absolute top-2 right-2 p-1 bg-surface-black/60 rounded-full text-white hover:text-red-400 transition-colors"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="mt-4 px-3 py-2 bg-red-500/10 border border-red-500/20 rounded-lg text-xs text-red-400 flex items-center gap-2">
          <span className="status-dot status-error" />
          {error}
          <button
            type="button"
            onClick={() => {
              setError('');
              // Re-invoke last action
              if (preview && mode === 'url') {
                uploadFromUrl();
              } else if (fileInputRef.current?.files?.[0]) {
                uploadFile(fileInputRef.current.files[0]);
              }
            }}
            className="ml-auto text-red-400 hover:text-red-300 transition-colors underline"
          >
            Tentar novamente
          </button>
        </div>
      )}
    </div>
  );
}
