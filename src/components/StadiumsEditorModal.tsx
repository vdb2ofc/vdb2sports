import { useState } from 'react';
import { MapPin, Plus, Trash2, X } from 'lucide-react';
import type { Lang, Stadium } from '../types/sports';
import { LogoUploader } from './LogoUploader';

interface StadiumsEditorModalProps {
  title: string;
  subtitle?: string;
  stadiums: Stadium[];
  lang: Lang;
  onSave: (next: Stadium[]) => void;
  onClose: () => void;
}

const COPY = {
  pt: {
    empty: 'Ainda não existem estádios definidos para esta edição.',
    name: 'Nome do estádio',
    city: 'Cidade',
    capacity: 'Lotação',
    surface: 'Relvado',
    photo: 'Foto do estádio (opcional)',
    add: 'Adicionar estádio',
    save: 'Guardar estádios',
    cancel: 'Cancelar',
  },
  en: {
    empty: 'No stadiums set for this edition yet.',
    name: 'Stadium name',
    city: 'City',
    capacity: 'Capacity',
    surface: 'Surface',
    photo: 'Stadium photo (optional)',
    add: 'Add stadium',
    save: 'Save stadiums',
    cancel: 'Cancel',
  },
  es: {
    empty: 'Aún no hay estadios definidos para esta edición.',
    name: 'Nombre del estadio',
    city: 'Ciudad',
    capacity: 'Aforo',
    surface: 'Superficie',
    photo: 'Foto del estadio (opcional)',
    add: 'Añadir estadio',
    save: 'Guardar estadios',
    cancel: 'Cancelar',
  },
};

export function StadiumsEditorModal({
  title,
  subtitle,
  stadiums,
  lang,
  onSave,
  onClose,
}: StadiumsEditorModalProps) {
  const C = COPY[lang];
  const [list, setList] = useState<Stadium[]>(() => stadiums.map((s) => ({ ...s })));
  const [name, setName] = useState('');
  const [city, setCity] = useState('');
  const [capacity, setCapacity] = useState('');
  const [surface, setSurface] = useState('');
  const [imageUrl, setImageUrl] = useState<string | undefined>(undefined);

  const handleAdd = () => {
    if (!name.trim()) return;
    const cap = parseInt(capacity, 10);
    setList((prev) => [
      ...prev,
      {
        id: `st-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
        name: name.trim(),
        city: city.trim() || undefined,
        capacity: !Number.isNaN(cap) && cap > 0 ? cap : undefined,
        surface: surface.trim() || undefined,
        imageUrl,
      },
    ]);
    setName('');
    setCity('');
    setCapacity('');
    setSurface('');
    setImageUrl(undefined);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 sm:p-5 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-[var(--line)] bg-[var(--surface)] shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-[var(--line)] px-5 py-4 sm:px-6">
          <div className="flex items-start gap-2.5">
            <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--tint2)] text-[var(--orange-ink)]">
              <MapPin className="h-4 w-4" />
            </span>
            <div>
              <h2 className="font-display text-lg font-extrabold text-[var(--ink)]">{title}</h2>
              {subtitle && <p className="text-xs text-[var(--muted)]">{subtitle}</p>}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={C.cancel}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--line)] text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4 thin-scroll">
          {list.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-[var(--line)] bg-[var(--bg)] px-4 py-6 text-center text-xs text-[var(--muted)]">
              {C.empty}
            </p>
          ) : (
            <div className="space-y-3">
              {list.map((st) => (
                <div
                  key={st.id}
                  className="space-y-2.5 rounded-2xl border border-[var(--line)] bg-[var(--bg)] p-3.5"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={st.name}
                      onChange={(e) =>
                        setList((prev) =>
                          prev.map((v) => (v.id === st.id ? { ...v, name: e.target.value } : v))
                        )
                      }
                      placeholder={C.name}
                      className="min-w-[160px] flex-1 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 text-sm font-semibold text-[var(--ink)]"
                    />
                    <input
                      type="text"
                      value={st.city ?? ''}
                      onChange={(e) =>
                        setList((prev) =>
                          prev.map((v) =>
                            v.id === st.id ? { ...v, city: e.target.value || undefined } : v
                          )
                        )
                      }
                      placeholder={C.city}
                      className="w-32 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 text-xs text-[var(--ink)]"
                    />
                    <input
                      type="number"
                      min={0}
                      value={st.capacity ?? ''}
                      onChange={(e) => {
                        const n = parseInt(e.target.value, 10);
                        setList((prev) =>
                          prev.map((v) =>
                            v.id === st.id
                              ? { ...v, capacity: !Number.isNaN(n) && n > 0 ? n : undefined }
                              : v
                          )
                        );
                      }}
                      placeholder={C.capacity}
                      className="w-24 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 font-mono-num text-xs text-[var(--ink)]"
                    />
                    <input
                      type="text"
                      value={st.surface ?? ''}
                      onChange={(e) =>
                        setList((prev) =>
                          prev.map((v) =>
                            v.id === st.id ? { ...v, surface: e.target.value || undefined } : v
                          )
                        )
                      }
                      placeholder={C.surface}
                      className="w-28 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 text-xs text-[var(--ink)]"
                    />
                    <button
                      type="button"
                      onClick={() => setList((prev) => prev.filter((v) => v.id !== st.id))}
                      aria-label="Remove"
                      className="rounded-lg p-1.5 text-[var(--muted)] hover:bg-[var(--tint2)] hover:text-[var(--orange-ink)] cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <LogoUploader
                    label={C.photo}
                    value={st.imageUrl}
                    onChange={(url) =>
                      setList((prev) =>
                        prev.map((v) => (v.id === st.id ? { ...v, imageUrl: url } : v))
                      )
                    }
                    lang={lang}
                    fallbackContent={<MapPin className="h-4 w-4 text-[var(--muted)]" />}
                  />
                </div>
              ))}
            </div>
          )}

          {/* Add new venue */}
          <div className="space-y-3 rounded-2xl border border-[var(--line)] bg-[var(--surface-alt)] p-4">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={C.name}
                className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--ink)]"
              />
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder={C.city}
                className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--ink)]"
              />
              <input
                type="number"
                min={0}
                value={capacity}
                onChange={(e) => setCapacity(e.target.value)}
                placeholder={C.capacity}
                className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 font-mono-num text-sm text-[var(--ink)]"
              />
              <input
                type="text"
                value={surface}
                onChange={(e) => setSurface(e.target.value)}
                placeholder={C.surface}
                className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--ink)]"
              />
            </div>
            <LogoUploader
              label={C.photo}
              value={imageUrl}
              onChange={setImageUrl}
              lang={lang}
              fallbackContent={<MapPin className="h-4 w-4 text-[var(--muted)]" />}
            />
            <button
              type="button"
              onClick={handleAdd}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--tint)] px-3.5 py-2 text-xs font-bold text-[var(--ink)] hover:bg-[var(--yellow)] hover:text-[var(--on-accent)] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{C.add}</span>
            </button>
          </div>
        </div>

        <div className="flex justify-end gap-2 border-t border-[var(--line)] px-5 py-4 sm:px-6">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[var(--line)] px-4 py-2 text-sm font-semibold text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer"
          >
            {C.cancel}
          </button>
          <button
            type="button"
            onClick={() => onSave(list)}
            className="rounded-xl bg-[var(--yellow)] px-5 py-2 text-sm font-bold text-[var(--on-accent)] hover:brightness-95 cursor-pointer"
          >
            {C.save}
          </button>
        </div>
      </div>
    </div>
  );
}
