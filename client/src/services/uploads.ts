import api, { getErrorMessage } from './api';
import type { AttachmentRef, FileKind, UploadConfig } from '../types';

let configPromise: Promise<UploadConfig> | null = null;

/** Yükləmə qaydaları serverdən bir dəfə alınır (xəta olsa, növbəti dəfə yenidən soruşulur) */
export const getUploadConfig = (): Promise<UploadConfig> => {
  configPromise ??= api
    .get<UploadConfig>('/uploads/config')
    .then((r) => r.data)
    .catch((err) => {
      configPromise = null;
      throw err;
    });
  return configPromise;
};

export const extOf = (name: string) => (name.includes('.') ? name.split('.').pop()!.toLowerCase() : '');

export const formatBytes = (bytes: number) =>
  bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1).replace('.0', '')} MB`;

const KIND_LABEL: Record<FileKind, string> = { image: 'Şəkil', video: 'Video', raw: 'Sənəd' };

/** Serverlə eyni yoxlama, yükləmədən əvvəl: uyğun deyilsə xəta mətni qaytarır */
export const checkFile = (file: File, config: UploadConfig): string | null => {
  const kind = config.extensions[extOf(file.name)];
  if (!kind) return `"${file.name}" faylı qəbul olunmur. İcazəli növlər: ${Object.keys(config.extensions).join(', ')}`;
  if (file.size === 0) return `"${file.name}" boşdur`;
  if (file.size > config.limits[kind]) {
    return `"${file.name}" çox böyükdür (${formatBytes(file.size)}). ${KIND_LABEL[kind]} ən çox ${formatBytes(config.limits[kind])} ola bilər`;
  }
  return null;
};

interface SignResponse {
  publicId: string;
  kind: FileKind;
  uploadUrl: string;
  fields: Record<string, string>;
}

/**
 * Faylı birbaşa Cloudinary-yə yükləyir (server yalnız imza verir) və tapşırığa bağlamaq üçün istinad qaytarır.
 * onProgress 0–100 arası faizi bildirir.
 */
export const uploadFile = async (file: File, onProgress: (percent: number) => void): Promise<AttachmentRef> => {
  let sign: SignResponse;
  try {
    sign = (await api.post<SignResponse>('/uploads/sign', { name: file.name, size: file.size, mime: file.type })).data;
  } catch (err) {
    throw new Error(getErrorMessage(err, `"${file.name}" yüklənmədi`), { cause: err });
  }

  const form = new FormData();
  Object.entries(sign.fields).forEach(([k, v]) => form.append(k, v));
  form.append('file', file);

  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', sign.uploadUrl);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) return resolve();
      reject(new Error(`"${file.name}" yüklənmədi (fayl xidməti qəbul etmədi)`));
    };
    xhr.onerror = () => reject(new Error(`"${file.name}" yüklənmədi. İnternet bağlantısını yoxlayın`));
    xhr.send(form);
  });

  return { publicId: sign.publicId, kind: sign.kind, name: file.name };
};
