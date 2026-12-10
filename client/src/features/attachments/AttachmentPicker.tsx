import { useRef } from 'react';
import { CircleCheck, LoaderCircle, Paperclip, X } from 'lucide-react';
import { formatBytes } from '../../services/uploads';
import { FileIcon } from './FileIcon';
import type { AttachmentDraft, DraftItem } from './useAttachmentDraft';

interface Props {
  draft: AttachmentDraft;
  id: string;
  label?: string;
}

/** Fayl seçimi: yükləmədən əvvəl baxış (şəkil/video), ad və ölçü; göndərişdə hər faylın yüklənmə zolağı */
export function AttachmentPicker({ draft, id, label = 'Fayllar' }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const { config, items, errors } = draft;
  // Xidmət söndürülübsə və köhnə fayl yoxdursa, heç nə göstərilmir
  if (!draft.enabled && items.length === 0) return null;

  const accept = config ? Object.keys(config.extensions).map((e) => `.${e}`).join(',') : undefined;
  const hintId = `${id}-hint`;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <span className="text-sm font-medium" id={`${id}-label`}>
          {label} <span className="font-normal text-muted">(istəyə bağlı)</span>
        </span>
        {draft.enabled && (
          <>
            <input
              ref={inputRef}
              id={id}
              type="file"
              multiple
              accept={accept}
              className="sr-only"
              aria-describedby={hintId}
              onChange={(e) => {
                draft.add(Array.from(e.target.files ?? []));
                e.target.value = '';
              }}
            />
            <button
              type="button"
              disabled={!draft.canAdd || draft.busy}
              onClick={() => inputRef.current?.click()}
              aria-describedby={hintId}
              className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-line-strong px-3 py-1.5 text-sm font-medium text-ink hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Paperclip className="w-4 h-4" aria-hidden /> Fayl əlavə et
            </button>
          </>
        )}
      </div>

      {config && draft.enabled && (
        <p id={hintId} className="text-xs text-muted">
          Ən çox {config.maxFiles} fayl · şəkil (jpg, png, webp) {formatBytes(config.limits.image)}, sənəd (pdf, Word, PowerPoint, Excel, zip){' '}
          {formatBytes(config.limits.raw)}, video (mp4, webm, mov) {formatBytes(config.limits.video)}-a qədər
        </p>
      )}

      {errors.length > 0 && (
        <ul role="alert" className="space-y-1 rounded-lg border border-danger/30 bg-danger-soft px-3 py-2 text-sm text-danger-ink">
          {errors.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      )}

      {items.length > 0 && (
        <ul className="space-y-1.5" aria-labelledby={`${id}-label`}>
          {items.map((item) => (
            <PickerRow key={item.key} item={item} disabled={draft.busy} onRemove={() => draft.remove(item.key)} onCancel={draft.cancel} />
          ))}
        </ul>
      )}
    </div>
  );
}

function PickerRow({ item, disabled, onRemove, onCancel }: { item: DraftItem; disabled: boolean; onRemove: () => void; onCancel: () => void }) {
  const uploading = item.source === 'new' && item.state === 'uploading';
  const name = item.source === 'existing' ? item.attachment.name : item.file.name;
  const size = item.source === 'existing' ? item.attachment.size : item.file.size;
  const kind = item.source === 'existing' ? item.attachment.kind : item.kind;
  const preview = item.source === 'existing' ? (kind === 'image' ? item.attachment.url : null) : item.previewUrl;

  return (
    <li className={`flex items-center gap-3 rounded-lg border bg-surface px-2.5 py-2 ${item.source === 'new' && item.state === 'error' ? 'border-danger/40' : 'border-line'}`}>
      <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-md bg-surface-2">
        {preview && kind === 'image' ? (
          <img src={preview} alt="" className="h-full w-full object-cover" />
        ) : preview && kind === 'video' ? (
          <video src={preview} muted preload="metadata" className="h-full w-full object-cover" aria-hidden />
        ) : (
          <FileIcon name={name} kind={kind} />
        )}
      </span>

      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium" title={name}>{name}</span>
        <span className="flex flex-wrap items-center gap-x-1.5 text-xs text-muted">
          <span className="nums whitespace-nowrap">{formatBytes(size)}</span>
          {item.source === 'existing' && <span>· əlavə edilib</span>}
          {item.source === 'new' && item.state === 'ready' && <span>· göndəriləndə yüklənəcək</span>}
          {item.source === 'new' && item.state === 'done' && (
            <span className="inline-flex items-center gap-1 text-primary-ink"><CircleCheck className="w-3.5 h-3.5" aria-hidden /> yükləndi</span>
          )}
        </span>
        {item.source === 'new' && item.state === 'uploading' && (
          <span className="mt-1 flex items-center gap-2">
            <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-label={`${name} yüklənir`}
              aria-valuenow={item.progress} aria-valuemin={0} aria-valuemax={100}>
              <span className="block h-full rounded-full bg-primary transition-[width] duration-200" style={{ width: `${item.progress}%` }} />
            </span>
            <span className="nums inline-flex items-center gap-1 text-xs text-muted">
              <LoaderCircle className="w-3.5 h-3.5 animate-spin" aria-hidden /> {item.progress}%
            </span>
          </span>
        )}
        {item.source === 'new' && item.state === 'error' && <span className="mt-0.5 block text-xs text-danger-ink">{item.error}</span>}
      </span>

      {/* Yüklənən fayl üçün X yükləməni dayandırır; digər fayllar yükləmə bitənə qədər çıxarılmır */}
      <button type="button" onClick={uploading ? onCancel : onRemove} disabled={disabled && !uploading}
        aria-label={uploading ? `"${name}" yükləməsini dayandır` : `"${name}" faylını çıxar`} title={uploading ? 'Yükləməni dayandır' : undefined}
        className="rounded-lg p-1.5 text-muted hover:bg-danger-soft hover:text-danger-ink disabled:opacity-50">
        <X className="w-4 h-4" aria-hidden />
      </button>
    </li>
  );
}
