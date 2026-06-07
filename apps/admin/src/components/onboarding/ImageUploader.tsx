'use client';

import { useCallback, useRef, useState } from 'react';
import { ImageIcon, Loader2, Trash2, Check, X } from 'lucide-react';
import { uploadAsset } from '@/lib/api';

const BOX = 256; // editor viewport (px)
const OUT = 400; // output dimension (px) — suggested logo size

interface ImageUploaderProps {
  value: string;
  onChange: (url: string) => void;
  onError?: (msg: string) => void;
}

/** Logo uploader with circular crop, zoom + pan, and MinIO upload. */
export function ImageUploader({ value, onChange, onError }: ImageUploaderProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [src, setSrc] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [uploading, setUploading] = useState(false);
  const dragging = useRef<{ x: number; y: number } | null>(null);

  const pick = () => fileRef.current?.click();

  const onFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onError?.('Selecione um arquivo de imagem.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setSrc(reader.result as string);
      setZoom(1);
      setOffset({ x: 0, y: 0 });
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const onPointerDown = (e: React.PointerEvent) => {
    dragging.current = { x: e.clientX - offset.x, y: e.clientY - offset.y };
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!dragging.current) return;
    setOffset({ x: e.clientX - dragging.current.x, y: e.clientY - dragging.current.y });
  };
  const onPointerUp = () => {
    dragging.current = null;
  };

  const confirm = useCallback(async () => {
    const img = imgRef.current;
    if (!img) return;
    const canvas = document.createElement('canvas');
    canvas.width = OUT;
    canvas.height = OUT;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Cover scale so the image fills the editor box, then apply user zoom.
    const cover = Math.max(BOX / img.naturalWidth, BOX / img.naturalHeight);
    const scale = cover * zoom * (OUT / BOX);
    const dw = img.naturalWidth * scale;
    const dh = img.naturalHeight * scale;
    const cx = OUT / 2 + offset.x * (OUT / BOX);
    const cy = OUT / 2 + offset.y * (OUT / BOX);

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, OUT, OUT);
    ctx.drawImage(img, cx - dw / 2, cy - dh / 2, dw, dh);

    setUploading(true);
    try {
      const blob: Blob | null = await new Promise((res) => canvas.toBlob(res, 'image/png', 0.92));
      if (!blob) throw new Error('Falha ao processar a imagem.');
      const url = await uploadAsset(blob, 'logo.png');
      onChange(url);
      setSrc(null);
    } catch (err) {
      onError?.((err as Error).message);
    } finally {
      setUploading(false);
    }
  }, [zoom, offset, onChange, onError]);

  // ── Editing mode ──
  if (src) {
    return (
      <div className="space-y-3">
        <div
          className="relative mx-auto overflow-hidden rounded-full border-2 border-accent/40 bg-ink-100 touch-none select-none"
          style={{ width: BOX, height: BOX, cursor: dragging.current ? 'grabbing' : 'grab' }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            ref={imgRef}
            src={src}
            alt="Pré-visualização do logo"
            draggable={false}
            className="pointer-events-none absolute left-1/2 top-1/2 max-w-none"
            style={{
              transform: `translate(-50%, -50%) translate(${offset.x}px, ${offset.y}px) scale(${zoom})`,
              width: BOX,
              height: 'auto',
            }}
          />
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-ink-500">Zoom</span>
          <input
            type="range"
            min={1}
            max={3}
            step={0.01}
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
            className="flex-1 accent-[var(--accent)]"
            aria-label="Ajustar zoom do logo"
          />
        </div>
        <div className="flex justify-center gap-2">
          <button
            type="button"
            onClick={() => setSrc(null)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-ink-200 px-3 py-2 text-sm font-medium hover:border-ink-950"
          >
            <X className="h-4 w-4" /> Cancelar
          </button>
          <button
            type="button"
            onClick={confirm}
            disabled={uploading}
            className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-ink-950 hover:shadow-md disabled:opacity-50"
          >
            {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
            {uploading ? 'Enviando...' : 'Aplicar'}
          </button>
        </div>
      </div>
    );
  }

  // ── Display / empty mode ──
  return (
    <div className="flex items-center gap-4">
      <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onFile} />
      <button
        type="button"
        onClick={pick}
        className="grid h-24 w-24 shrink-0 place-items-center overflow-hidden rounded-full border-2 border-dashed border-ink-200 bg-ink-50 transition-colors hover:border-accent/60"
        aria-label="Enviar logo da loja"
      >
        {value ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={value} alt="Logo da loja" className="h-full w-full object-cover" />
        ) : (
          <ImageIcon className="h-7 w-7 text-ink-400" strokeWidth={1.6} />
        )}
      </button>
      <div className="space-y-1">
        <button
          type="button"
          onClick={pick}
          className="rounded-lg border border-ink-200 px-3 py-1.5 text-sm font-medium hover:border-ink-950"
        >
          {value ? 'Trocar logo' : 'Enviar logo'}
        </button>
        {value && (
          <button
            type="button"
            onClick={() => onChange('')}
            className="ml-2 inline-flex items-center gap-1 text-sm text-ink-400 hover:text-[var(--danger)]"
          >
            <Trash2 className="h-3.5 w-3.5" /> Remover
          </button>
        )}
        <p className="text-xs text-ink-400">PNG ou JPG, sugerido 400×400.</p>
      </div>
    </div>
  );
}
