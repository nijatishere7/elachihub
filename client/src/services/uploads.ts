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

/** Bu müddətdə heç bir bayt getməsə, yükləmə dayandırılır (zəif şəbəkədə sonsuz gözləmə olmasın) */
const STALL_MS = 60_000;

/**
 * Faylı birbaşa Cloudinary-yə yükləyir (server yalnız imza verir) və tapşırığa bağlamaq üçün istinad qaytarır.
 * onProgress 0–100 arası faizi bildirir; signal ilə istifadəçi yükləməni dayandıra bilər.
 */
export const uploadFile = async (file: File, onProgress: (percent: number) => void, signal?: AbortSignal): Promise<AttachmentRef> => {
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
    let lastActivity = Date.now();
    let stalled = false;
    const watchdog = setInterval(() => {
      if (Date.now() - lastActivity < STALL_MS) return;
      stalled = true;
      xhr.abort();
    }, 5000);
    const onCancel = () => xhr.abort();
    const done = () => {
      clearInterval(watchdog);
      signal?.removeEventListener('abort', onCancel);
    };

    xhr.open('POST', sign.uploadUrl);
    xhr.upload.onprogress = (e) => {
      lastActivity = Date.now();
      if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => {
      done();
      if (xhr.status >= 200 && xhr.status < 300) return resolve();
      reject(new Error(`"${file.name}" yüklənmədi (fayl xidməti qəbul etmədi)`));
    };
    xhr.onerror = () => {
      done();
      reject(new Error(`"${file.name}" yüklənmədi. İnternet bağlantısını yoxlayın`));
    };
    xhr.onabort = () => {
      done();
      reject(new Error(stalled ? `"${file.name}" yüklənmədi: bağlantı 1 dəqiqə cavab vermədi. Yenidən cəhd edin` : `"${file.name}" yükləməsi dayandırıldı`));
    };
    if (signal?.aborted) return onCancel();
    signal?.addEventListener('abort', onCancel);
    xhr.send(form);
  });

  return { publicId: sign.publicId, kind: sign.kind, name: file.name };
};
