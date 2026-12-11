import { v2 as cloudinary } from 'cloudinary';
import { env } from '../config/env';

/**
 * Fayl saxlama: Cloudinary (pulsuz plan). Render diski müvəqqətidir, ona görə fayl serverdə saxlanmır:
 * brauzer faylı imzalı sorğu ilə birbaşa Cloudinary-yə yükləyir, server yalnız istinadı (publicId) saxlayır.
 * Fayllar "authenticated" növündədir: açıq linki yoxdur, yalnız server müddətli imzalı link verir.
 */
export type FileKind = 'image' | 'video' | 'raw';

/** Göstərmə/yükləmə linkinin ömrü */
const URL_TTL_S = 2 * 3600;

const cfg = env.cloudinary;
if (cfg) cloudinary.config({ cloud_name: cfg.cloudName, api_key: cfg.apiKey, api_secret: cfg.apiSecret, secure: true });

const nowS = () => Math.floor(Date.now() / 1000);

/** Testlərdə metodlar saxta versiya ilə əvəz olunur (real hesaba sorğu getmir) */
export const storage = {
  enabled: cfg !== null,

  /** Brauzerin birbaşa yükləməsi üçün imzalı sahələr; publicId-ni server seçir */
  signUpload(publicId: string, kind: FileKind, formats: string[]) {
    const params: Record<string, string> = {
      timestamp: String(nowS()),
      public_id: publicId,
      type: 'authenticated',
      // Eyni imza ilə artıq yoxlanmış faylın üzərinə başqa məzmun yazılmasın
      overwrite: 'false',
    };
    if (kind !== 'raw') params.allowed_formats = formats.join(',');
    const signature = cloudinary.utils.api_sign_request(params, cfg!.apiSecret);
    return {
      uploadUrl: `https://api.cloudinary.com/v1_1/${cfg!.cloudName}/${kind}/upload`,
      fields: { ...params, api_key: cfg!.apiKey, signature },
    };
  },

  /** Yüklənmiş faylın real ölçüsü və formatı (yoxdursa null) */
  async inspect(publicId: string, kind: FileKind): Promise<{ bytes: number; format: string } | null> {
    try {
      const r = await cloudinary.api.resource(publicId, { resource_type: kind, type: 'authenticated' });
      return { bytes: Number(r.bytes) || 0, format: String(r.format ?? '') };
    } catch (err) {
      if ((err as { error?: { http_code?: number } })?.error?.http_code === 404) return null;
      throw err;
    }
  },

  /** Müddətli imzalı link: download=true olanda brauzer faylı endirir */
  url(publicId: string, kind: FileKind, format: string, download = false, ttlS = URL_TTL_S): string {
    return cloudinary.utils.private_download_url(publicId, kind === 'raw' ? '' : format, {
      resource_type: kind,
      type: 'authenticated',
      expires_at: nowS() + ttlS,
      attachment: download,
    });
  },

  /** Qovluqdakı bütün fayllar (təmizləmə skripti üçün) */
  async list(prefix: string, kind: FileKind): Promise<{ publicId: string; createdAt: Date }[]> {
    const out: { publicId: string; createdAt: Date }[] = [];
    let cursor: string | undefined;
    do {
      const r = await cloudinary.api.resources({
        type: 'authenticated',
        resource_type: kind,
        prefix,
        max_results: 500,
        next_cursor: cursor,
      });
      for (const f of r.resources) out.push({ publicId: f.public_id, createdAt: new Date(f.created_at) });
      cursor = r.next_cursor;
    } while (cursor);
    return out;
  },

  async destroy(publicId: string, kind: FileKind): Promise<void> {
    await cloudinary.uploader.destroy(publicId, { resource_type: kind, type: 'authenticated', invalidate: true });
  },
};
