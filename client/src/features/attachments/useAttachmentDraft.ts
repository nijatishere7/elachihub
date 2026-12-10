import { useCallback, useEffect, useRef, useState } from 'react';
import { checkFile, extOf, getUploadConfig, uploadFile } from '../../services/uploads';
import type { Attachment, AttachmentRef, FileKind, UploadConfig } from '../../types';

export type DraftItem =
  | { key: string; source: 'existing'; attachment: Attachment }
  | {
      key: string;
      source: 'new';
      file: File;
      kind: FileKind;
      /** Şəkil/video üçün yükləmədən əvvəl baxış (object URL) */
      previewUrl: string | null;
      state: 'ready' | 'uploading' | 'done' | 'error';
      progress: number;
      ref?: AttachmentRef;
      error?: string;
    };

let seq = 0;
const nextKey = () => `f${++seq}`;
const fromExisting = (list: Attachment[]): DraftItem[] => list.map((a) => ({ key: a.publicId, source: 'existing', attachment: a }));
const revoke = (items: DraftItem[]) => items.forEach((i) => i.source === 'new' && i.previewUrl && URL.revokeObjectURL(i.previewUrl));

/**
 * Formadakı fayl siyahısı: köhnə fayllar + seçilmiş (hələ yüklənməmiş) fayllar.
 * Fayllar forma göndəriləndə yüklənir (uploadAll), ona görə istifadəçi əvvəlcə baxıb seçimi dəyişə bilər.
 */
export function useAttachmentDraft(initial: Attachment[] = []) {
  const [config, setConfig] = useState<UploadConfig | null>(null);
  const [items, setItems] = useState<DraftItem[]>(() => fromExisting(initial));
  const [errors, setErrors] = useState<string[]>([]);
  // Hadisə funksiyaları ən son siyahını oxusun
  const itemsRef = useRef(items);
  useEffect(() => {
    itemsRef.current = items;
  });

  useEffect(() => {
    let alive = true;
    getUploadConfig()
      .then((c) => alive && setConfig(c))
      .catch(() => alive && setConfig(null));
    return () => {
      alive = false;
    };
  }, []);

  // Forma bağlananda baxış URL-ləri yaddaşda qalmasın
  useEffect(() => () => revoke(itemsRef.current), []);

  const patch = (key: string, change: Partial<Extract<DraftItem, { source: 'new' }>>) =>
    setItems((list) => list.map((i) => (i.key === key && i.source === 'new' ? { ...i, ...change } : i)));

  const add = (files: File[]) => {
    if (!config) return;
    const problems: string[] = [];
    const accepted: DraftItem[] = [];
    for (const file of files) {
      if (itemsRef.current.length + accepted.length >= config.maxFiles) {
        problems.push(`Ən çox ${config.maxFiles} fayl əlavə etmək olar`);
        break;
      }
      const problem = checkFile(file, config);
      if (problem) {
        problems.push(problem);
        continue;
      }
      const kind = config.extensions[extOf(file.name)];
      accepted.push({
        key: nextKey(),
        source: 'new',
        file,
        kind,
        previewUrl: kind === 'raw' ? null : URL.createObjectURL(file),
        state: 'ready',
        progress: 0,
      });
    }
    setErrors(problems);
    setItems((list) => [...list, ...accepted]);
  };

  const remove = (key: string) => {
    revoke(itemsRef.current.filter((i) => i.key === key));
    setItems((list) => list.filter((i) => i.key !== key));
    setErrors([]);
  };

  // Gedən yükləməni dayandırmaq üçün (cancel)
  const abortRef = useRef<AbortController | null>(null);
  useEffect(() => () => abortRef.current?.abort(), []);

  /** Yüklənməmiş faylları yükləyir və bütün siyahının istinadlarını qaytarır; biri alınmasa, xəta atır */
  const uploadAll = useCallback(async (): Promise<AttachmentRef[]> => {
    setErrors([]);
    const controller = new AbortController();
    abortRef.current = controller;
    const refs: AttachmentRef[] = [];
    for (const item of itemsRef.current) {
      if (item.source === 'existing') {
        const { publicId, kind, name } = item.attachment;
        refs.push({ publicId, kind, name });
        continue;
      }
      if (item.state === 'done' && item.ref) {
        refs.push(item.ref);
        continue;
      }
      patch(item.key, { state: 'uploading', progress: 0, error: undefined });
      try {
        const ref = await uploadFile(item.file, (progress) => patch(item.key, { progress }), controller.signal);
        patch(item.key, { state: 'done', progress: 100, ref });
        refs.push(ref);
      } catch (err) {
        const message = err instanceof Error ? err.message : `"${item.file.name}" yüklənmədi`;
        patch(item.key, { state: 'error', error: message });
        throw new Error(message, { cause: err });
      }
    }
    return refs;
  }, []);

  /** Uğurlu göndərişdən sonra: siyahı serverin qaytardığı fayllarla yenilənir */
  const reset = useCallback((next: Attachment[] = []) => {
    revoke(itemsRef.current);
    setItems(fromExisting(next));
    setErrors([]);
  }, []);

  const cancel = useCallback(() => abortRef.current?.abort(), []);

  const enabled = !!config?.enabled;
  return {
    config,
    enabled,
    items,
    errors,
    add,
    remove,
    uploadAll,
    cancel,
    reset,
    busy: items.some((i) => i.source === 'new' && i.state === 'uploading'),
    canAdd: enabled && items.length < (config?.maxFiles ?? 0),
  };
}

export type AttachmentDraft = ReturnType<typeof useAttachmentDraft>;
