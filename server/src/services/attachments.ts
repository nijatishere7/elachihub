import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import Task from '../models/Task';
import TaskProgress from '../models/TaskProgress';
import type { IAttachment } from '../models/Attachment';
import { HttpError } from '../utils/http';
import { storage, type FileKind } from './storage';

/** İcazəli fayllar: uzantı → növ və brauzerin göndərə biləcəyi MIME tipləri. Qalan hər şey (exe, js, html...) rədd edilir. */
const FILE_RULES: Record<string, { kind: FileKind; mimes: string[] }> = {
  jpg: { kind: 'image', mimes: ['image/jpeg'] },
  jpeg: { kind: 'image', mimes: ['image/jpeg'] },
  png: { kind: 'image', mimes: ['image/png'] },
  webp: { kind: 'image', mimes: ['image/webp'] },
  mp4: { kind: 'video', mimes: ['video/mp4'] },
  webm: { kind: 'video', mimes: ['video/webm'] },
  mov: { kind: 'video', mimes: ['video/quicktime'] },
  pdf: { kind: 'raw', mimes: ['application/pdf'] },
  doc: { kind: 'raw', mimes: ['application/msword'] },
  docx: { kind: 'raw', mimes: ['application/vnd.openxmlformats-officedocument.wordprocessingml.document'] },
  ppt: { kind: 'raw', mimes: ['application/vnd.ms-powerpoint'] },
  pptx: { kind: 'raw', mimes: ['application/vnd.openxmlformats-officedocument.presentationml.presentation'] },
  xls: { kind: 'raw', mimes: ['application/vnd.ms-excel'] },
  xlsx: { kind: 'raw', mimes: ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'] },
  zip: { kind: 'raw', mimes: ['application/zip', 'application/x-zip-compressed'] },
};

const MB = 1024 * 1024;
/** Cloudinary pulsuz planı: şəkil və sənəd ≤10 MB; video üçün aylıq limiti qorumaq məqsədilə 50 MB */
export const SIZE_LIMITS: Record<FileKind, number> = { image: 10 * MB, video: 50 * MB, raw: 10 * MB };
export const MAX_FILES = 5;
export const FOLDER = 'elachihub';

/** Cloudinary şəkil/video formatları (jpeg → jpg) */
const FORMATS: Record<'image' | 'video', string[]> = { image: ['jpg', 'png', 'webp'], video: ['mp4', 'webm', 'mov'] };

const extOf = (name: string) => (name.includes('.') ? name.split('.').pop()!.toLowerCase() : '');
const kindLabel: Record<FileKind, string> = { image: 'Şəkil', video: 'Video', raw: 'Sənəd' };
const mbText = (bytes: number) => `${Math.round(bytes / MB)} MB`;

/** Client üçün qaydalar: forma eyni yoxlamanı yükləmədən əvvəl edir */
export const uploadConfig = () => ({
  enabled: storage.enabled,
  maxFiles: MAX_FILES,
  limits: SIZE_LIMITS,
  extensions: Object.fromEntries(Object.entries(FILE_RULES).map(([ext, r]) => [ext, r.kind])),
});

/** Fayl adı və MIME-yə görə növü müəyyən edir; icazəsiz faylda 400 */
export const ruleFor = (name: string, mime: string): { ext: string; kind: FileKind } => {
  const ext = extOf(name);
  const rule = FILE_RULES[ext];
  if (!rule) {
    throw new HttpError(400, `"${name}" faylı qəbul olunmur. İcazəli növlər: ${Object.keys(FILE_RULES).join(', ')}`);
  }
  // Bəzi brauzerlər MIME göndərmir; göndəribsə, uzantıya uyğun olmalıdır
  if (mime && !rule.mimes.includes(mime.toLowerCase())) {
    throw new HttpError(400, `"${name}" faylının növü uzantısına uyğun deyil`);
  }
  return { ext, kind: rule.kind };
};

export const checkSize = (name: string, kind: FileKind, bytes: number) => {
  if (bytes > SIZE_LIMITS[kind]) {
    throw new HttpError(400, `"${name}" çox böyükdür. ${kindLabel[kind]} ən çox ${mbText(SIZE_LIMITS[kind])} ola bilər`);
  }
};

/** Hər istifadəçinin faylı öz qovluğunda: başqasının faylını özünə "bağlamaq" olmur */
const userPrefix = (userId: unknown) => `${FOLDER}/${String(userId)}/`;
export const newPublicId = (userId: unknown, ext: string, kind: FileKind) =>
  `${userPrefix(userId)}${randomUUID()}${kind === 'raw' ? `.${ext}` : ''}`;

export const formatsFor = (kind: FileKind) => (kind === 'raw' ? [] : FORMATS[kind]);

const cleanName = (name: string) => name.replace(/[\u0000-\u001f\u007f/\\]/g, '').trim().slice(0, 150) || 'fayl';

export const attachmentRefSchema = z.object({
  publicId: z.string({ message: 'Fayl istinadı yanlışdır' }).min(1).max(300),
  kind: z.enum(['image', 'video', 'raw'], { message: 'Fayl növü yanlışdır' }),
  name: z.string({ message: 'Fayl adı yanlışdır' }).trim().min(1).max(200),
});
export const attachmentListSchema = z
  .array(attachmentRefSchema)
  .max(MAX_FILES, { message: `Ən çox ${MAX_FILES} fayl əlavə etmək olar` });
export type AttachmentRef = z.infer<typeof attachmentRefSchema>;

/**
 * Client-in göndərdiyi siyahını yoxlanmış fayllara çevirir.
 * Artıq sənəddə olanlar olduğu kimi qalır; yenilər Cloudinary-də yoxlanır (mövcudluq, real ölçü, format).
 */
export const resolveAttachments = async (
  userId: unknown,
  refs: AttachmentRef[],
  existing: IAttachment[] = []
): Promise<IAttachment[]> => {
  const unique = [...new Map(refs.map((r) => [r.publicId, r])).values()];
  if (unique.length > MAX_FILES) throw new HttpError(400, `Ən çox ${MAX_FILES} fayl əlavə etmək olar`);

  const result: IAttachment[] = [];
  for (const ref of unique) {
    const kept = existing.find((a) => a.publicId === ref.publicId);
    if (kept) {
      result.push(kept);
      continue;
    }
    if (!storage.enabled) throw new HttpError(503, 'Fayl yükləmə hələ aktiv deyil');
    if (!ref.publicId.startsWith(userPrefix(userId))) throw new HttpError(400, 'Fayl tapılmadı və ya sizə aid deyil');

    const { ext, kind } = ruleFor(ref.name, '');
    if (kind !== ref.kind || (kind === 'raw' && extOf(ref.publicId) !== ext)) {
      throw new HttpError(400, `"${ref.name}" faylının növü uyğun deyil`);
    }
    const info = await storage.inspect(ref.publicId, kind);
    if (!info) throw new HttpError(400, `"${ref.name}" yüklənməyib. Yenidən cəhd edin`);
    if (info.bytes > SIZE_LIMITS[kind] || (kind !== 'raw' && !FORMATS[kind].includes(info.format))) {
      await storage.destroy(ref.publicId, kind).catch(() => {});
      checkSize(ref.name, kind, info.bytes);
      throw new HttpError(400, `"${ref.name}" faylının formatı qəbul olunmur`);
    }
    result.push({
      publicId: ref.publicId,
      kind,
      name: cleanName(ref.name),
      size: info.bytes,
      format: kind === 'raw' ? ext : info.format,
      uploadedBy: userId as IAttachment['uploadedBy'],
      at: new Date(),
    });
  }
  return result;
};

/** Client üçün: hər fayla müddətli göstərmə və endirmə linki (yalnız icazəli istifadəçiyə göndərilən cavablarda çağırılır) */
export const serializeAttachments = (list: IAttachment[] | undefined | null, ttlS?: number) =>
  (list ?? []).map((a) => ({
    publicId: a.publicId,
    kind: a.kind,
    name: a.name,
    size: a.size,
    format: a.format,
    url: storage.enabled ? storage.url(a.publicId, a.kind, a.format, false, ttlS) : '',
    downloadUrl: storage.enabled ? storage.url(a.publicId, a.kind, a.format, true, ttlS) : '',
  }));

/** Fayl hələ hansısa tapşırıq və ya təhvildədir? */
export const isFileUsed = async (publicId: string): Promise<boolean> =>
  Boolean(
    (await Task.exists({ 'attachments.publicId': publicId })) ||
      (await TaskProgress.exists({ 'attachments.publicId': publicId }))
  );

/** Artıq heç bir tapşırıq/təhvildə istifadə olunmayan faylları Cloudinary-dən silir (seriya surətləri faylı paylaşa bilər) */
export const releaseFiles = async (list: IAttachment[]): Promise<void> => {
  if (!storage.enabled) return;
  for (const a of list) {
    if (await isFileUsed(a.publicId)) continue;
    // Silinmə alınmasa, tapşırıq əməliyyatı dayanmır; fayl yetim qalır
    await storage.destroy(a.publicId, a.kind).catch((err) => console.error('[storage] silinmədi:', a.publicId, err));
  }
};

/** Siyahıdan çıxarılmış fayllar */
export const removedFrom = (before: IAttachment[], after: IAttachment[]) =>
  before.filter((a) => !after.some((b) => b.publicId === a.publicId));
