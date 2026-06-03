'use client';

import { useState, useRef, useCallback } from 'react';
import { Upload, X, GripVertical, Loader2, Image as ImageIcon, AlertCircle } from 'lucide-react';

interface UploadFile {
  id: string;
  file: File;
  preview: string;
  progress: number;
  status: 'pending' | 'uploading' | 'done' | 'error';
  error?: string;
}

interface DragDropUploaderProps {
  onUpload: (file: File) => Promise<string>;
  maxFiles?: number;
  maxSizeMB?: number;
  accept?: string;
  existingImages?: string[];
  onReorder?: (images: string[]) => void;
  onRemove?: (url: string) => void;
}

let fileIdCounter = 0;

export function DragDropUploader({
  onUpload,
  maxFiles = 10,
  maxSizeMB = 5,
  accept = 'image/*',
  existingImages = [],
  onReorder,
  onRemove,
}: DragDropUploaderProps) {
  const [files, setFiles] = useState<UploadFile[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const totalImages = existingImages.length + files.filter((f) => f.status === 'done').length;

  const handleFiles = useCallback(async (newFiles: FileList | File[]) => {
    const arr = Array.from(newFiles);
    const remaining = maxFiles - totalImages;
    const toAdd = arr.slice(0, remaining);

    const uploadFiles: UploadFile[] = toAdd.map((file) => ({
      id: `upload-${++fileIdCounter}`,
      file,
      preview: URL.createObjectURL(file),
      progress: 0,
      status: 'pending' as const,
    }));

    // Validate sizes
    for (const uf of uploadFiles) {
      if (uf.file.size > maxSizeMB * 1024 * 1024) {
        uf.status = 'error';
        uf.error = `Arquivo muito grande (max ${maxSizeMB}MB)`;
      }
    }

    setFiles((prev) => [...prev, ...uploadFiles]);

    // Upload pending files
    for (const uf of uploadFiles) {
      if (uf.status === 'error') continue;

      setFiles((prev) =>
        prev.map((f) => (f.id === uf.id ? { ...f, status: 'uploading', progress: 20 } : f))
      );

      try {
        // Simulate progress
        const progressInterval = setInterval(() => {
          setFiles((prev) =>
            prev.map((f) =>
              f.id === uf.id && f.progress < 90
                ? { ...f, progress: f.progress + 10 }
                : f
            )
          );
        }, 200);

        await onUpload(uf.file);

        clearInterval(progressInterval);
        setFiles((prev) =>
          prev.map((f) => (f.id === uf.id ? { ...f, status: 'done', progress: 100 } : f))
        );
      } catch (err) {
        setFiles((prev) =>
          prev.map((f) =>
            f.id === uf.id
              ? { ...f, status: 'error', error: 'Falha no upload', progress: 0 }
              : f
          )
        );
      }
    }
  }, [maxFiles, totalImages, maxSizeMB, onUpload]);

  function handleDragOver(e: React.DragEvent) {
    e.preventDefault();
    setIsDragging(true);
  }

  function handleDragLeave() {
    setIsDragging(false);
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files.length > 0) {
      handleFiles(e.dataTransfer.files);
    }
  }

  function removeFile(id: string) {
    setFiles((prev) => {
      const f = prev.find((p) => p.id === id);
      if (f) URL.revokeObjectURL(f.preview);
      return prev.filter((p) => p.id !== id);
    });
  }

  // Existing images drag reorder
  function handleImageDragStart(idx: number) {
    setDragIndex(idx);
  }

  function handleImageDragOver(e: React.DragEvent, idx: number) {
    e.preventDefault();
    if (dragIndex === null || dragIndex === idx) return;
    const newImages = [...existingImages];
    const [moved] = newImages.splice(dragIndex, 1);
    newImages.splice(idx, 0, moved);
    onReorder?.(newImages);
    setDragIndex(idx);
  }

  function handleImageDragEnd() {
    setDragIndex(null);
  }

  return (
    <div className="space-y-4">
      {/* Existing images */}
      {existingImages.length > 0 && (
        <div>
          <p className="text-xs text-ink-500 mb-2 uppercase font-medium">
            Imagens ({existingImages.length})
          </p>
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2">
            {existingImages.map((url, idx) => (
              <div
                key={url}
                draggable
                onDragStart={() => handleImageDragStart(idx)}
                onDragOver={(e) => handleImageDragOver(e, idx)}
                onDragEnd={handleImageDragEnd}
                className={`relative group aspect-square rounded-lg overflow-hidden border ${
                  dragIndex === idx ? 'border-accent' : 'border-ink-200'
                } bg-white cursor-grab active:cursor-grabbing`}
              >
                <img
                  src={url}
                  alt={`Imagem ${idx + 1}`}
                  className="w-full h-full object-cover"
                  loading="lazy"
                />
                <div className="absolute inset-0 bg-ink-950/28 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                  <GripVertical className="h-4 w-4 text-white" />
                  {onRemove && (
                    <button
                      onClick={() => onRemove(url)}
                      className="p-1 bg-red-500/20 rounded-full text-[var(--danger)] hover:bg-red-500/30"
                      aria-label={`Remover imagem ${idx + 1}`}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>
                {idx === 0 && (
                  <span className="absolute top-1 left-1 text-[8px] bg-accent text-ink-950 px-1 rounded font-bold">
                    Principal
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Drop zone */}
      {totalImages < maxFiles && (
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={() => inputRef.current?.click()}
          className={`upload-zone ${isDragging ? 'upload-zone-active' : ''}`}
          role="button"
          tabIndex={0}
          aria-label="Arraste imagens ou clique para selecionar"
          onKeyDown={(e) => { if (e.key === 'Enter') inputRef.current?.click(); }}
        >
          <Upload className={`h-8 w-8 mx-auto mb-2 ${isDragging ? 'text-green-700' : 'text-ink-400'}`} />
          <p className="text-sm text-ink-500">
            {isDragging ? 'Solte aqui!' : 'Arraste imagens ou clique para selecionar'}
          </p>
          <p className="text-xs text-ink-400 mt-1">
            PNG, JPG, WebP até {maxSizeMB}MB — {maxFiles - totalImages} restante(s)
          </p>
          <input
            ref={inputRef}
            type="file"
            accept={accept}
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files) handleFiles(e.target.files);
              e.target.value = '';
            }}
          />
        </div>
      )}

      {/* Upload queue */}
      {files.length > 0 && (
        <div className="space-y-2">
          {files.map((uf) => (
            <div key={uf.id} className="flex items-center gap-3 bg-ink-50 p-2 rounded-lg">
              <div className="w-10 h-10 rounded overflow-hidden bg-ink-100 shrink-0">
                {uf.preview ? (
                  <img src={uf.preview} alt="" className="w-full h-full object-cover" />
                ) : (
                  <ImageIcon className="w-full h-full p-2 text-ink-400" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs truncate">{uf.file.name}</p>
                {uf.status === 'uploading' && (
                  <div className="upload-progress mt-1">
                    <div className="upload-progress-bar" style={{ width: `${uf.progress}%` }} />
                  </div>
                )}
                {uf.status === 'error' && (
                  <p className="text-[10px] text-[var(--danger)] flex items-center gap-1 mt-0.5">
                    <AlertCircle className="h-3 w-3" /> {uf.error}
                  </p>
                )}
                {uf.status === 'done' && (
                  <p className="text-[10px] text-green-700 mt-0.5">✓ Enviado</p>
                )}
              </div>
              <div className="shrink-0">
                {uf.status === 'uploading' ? (
                  <Loader2 className="h-4 w-4 animate-spin text-green-700" />
                ) : (
                  <button
                    onClick={() => removeFile(uf.id)}
                    className="p-1 text-ink-400 hover:text-[var(--danger)] transition-colors"
                    aria-label={`Remover ${uf.file.name}`}
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
