import { useEffect, useRef, useState } from 'react';
import { Image as ImageIcon, Trash2, Upload } from 'lucide-react';
import type { Lang } from '../types/sports';

interface LogoUploaderProps {
  label: string;
  value?: string;
  onChange: (nextUrl: string | undefined) => void;
  lang: Lang;
  /** Max pixel dimension when resizing uploaded raster images */
  maxSize?: number;
  /** Shape of the preview container */
  variant?: 'circle' | 'banner';
  /** Fallback text/initials preview if empty or broken */
  fallbackContent?: React.ReactNode;
}

const LABELS = {
  pt: {
    upload: 'Carregar imagem',
    clear: 'Remover logo',
    urlPlaceholder: 'Ou cola um URL / caminho (ex: ./logos/clube.png)',
    error: 'Não foi possível ler a imagem. Usa PNG, JPG, WebP ou SVG.',
    hint: 'PNG, JPG, WebP ou SVG — guardado diretamente no universe.json.',
  },
  en: {
    upload: 'Upload image',
    clear: 'Remove logo',
    urlPlaceholder: 'Or paste a URL / path (e.g. ./logos/club.png)',
    error: 'Could not read image. Use PNG, JPG, WebP or SVG.',
    hint: 'PNG, JPG, WebP or SVG — saved directly in universe.json.',
  },
  es: {
    upload: 'Subir imagen',
    clear: 'Quitar logo',
    urlPlaceholder: 'O pega una URL / ruta (ej. ./logos/club.png)',
    error: 'No se pudo leer la imagen. Usa PNG, JPG, WebP o SVG.',
    hint: 'PNG, JPG, WebP o SVG — guardado directamente en universe.json.',
  },
};

function resizeImageToDataUrl(file: File, maxSize: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('read_error'));
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result) {
        reject(new Error('empty'));
        return;
      }
      // Keep SVG directly so vector sharpness is preserved
      if (file.type === 'image/svg+xml') {
        resolve(result);
        return;
      }
      const img = new Image();
      img.onerror = () => resolve(result); // fallback to raw data URL
      img.onload = () => {
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        if (w <= 0 || h <= 0) {
          resolve(result);
          return;
        }
        const scale = Math.min(1, maxSize / Math.max(w, h));
        const targetW = Math.max(1, Math.round(w * scale));
        const targetH = Math.max(1, Math.round(h * scale));
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(result);
          return;
        }
        ctx.clearRect(0, 0, targetW, targetH);
        ctx.drawImage(img, 0, 0, targetW, targetH);
        try {
          // Keep transparency via WebP/PNG
          const encoded =
            file.type === 'image/jpeg'
              ? canvas.toDataURL('image/jpeg', 0.86)
              : canvas.toDataURL('image/webp', 0.88);
          resolve(encoded);
        } catch {
          resolve(result);
        }
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
  });
}

export function LogoUploader({
  label,
  value,
  onChange,
  lang,
  maxSize = 256,
  variant = 'circle',
  fallbackContent,
}: LogoUploaderProps) {
  const L = LABELS[lang];
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [imgFailed, setImgFailed] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setImgFailed(false);
  }, [value]);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError(L.error);
      return;
    }
    setError(null);
    try {
      const dataUrl = await resizeImageToDataUrl(file, maxSize);
      onChange(dataUrl);
    } catch {
      setError(L.error);
    }
  };

  const hasValidImg = Boolean(value && value.trim() && !imgFailed);
  const isUrlDisplayable = value && !value.startsWith('data:') ? value : '';

  return (
    <div className="space-y-2">
      <div className="text-xs font-semibold text-[var(--muted)]">{label}</div>
      <div className="flex flex-wrap items-center gap-3">
        {/* Preview box */}
        {variant === 'banner' ? (
          <div className="relative flex h-20 w-36 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--bg)]">
            {hasValidImg ? (
              <img
                src={value}
                alt={label}
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <ImageIcon className="h-6 w-6 text-[var(--muted)]" />
            )}
          </div>
        ) : (
          <div className="relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[var(--line)] bg-[var(--bg)]">
            {hasValidImg ? (
              <img
                src={value}
                alt={label}
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="h-full w-full object-contain p-0.5"
              />
            ) : (
              fallbackContent ?? <ImageIcon className="h-5 w-5 text-[var(--muted)]" />
            )}
          </div>
        )}

        <div className="min-w-[200px] flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={inputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                void handleFile(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-1.5 text-xs font-bold text-[var(--ink)] hover:border-[var(--orange)] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>{L.upload}</span>
            </button>

            {value && (
              <button
                type="button"
                onClick={() => {
                  onChange(undefined);
                  setError(null);
                }}
                className="inline-flex items-center gap-1 rounded-xl border border-[var(--line)] bg-[var(--bg)] px-2.5 py-1.5 text-xs font-bold text-[var(--orange-ink)] hover:bg-[var(--tint2)] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{L.clear}</span>
              </button>
            )}
          </div>

          <input
            type="text"
            value={isUrlDisplayable}
            onChange={(e) => {
              const v = e.target.value.trim();
              setError(null);
              onChange(v || undefined);
            }}
            placeholder={L.urlPlaceholder}
            className="w-full rounded-xl border border-[var(--line)] bg-[var(--bg)] px-3 py-1.5 text-xs text-[var(--ink)]"
          />

          <p className="text-[11px] text-[var(--muted)]">{L.hint}</p>
          {error && <p className="text-xs font-semibold text-[var(--orange-ink)]">{error}</p>}
        </div>
      </div>
    </div>
  );
}
