import dotenv from 'dotenv';

dotenv.config();

const required = (name: string): string => {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`${name} mühit dəyişəni təyin olunmayıb (.env faylını yoxlayın)`);
  }
  return value;
};

const jwtSecret = required('JWT_SECRET');
if (jwtSecret.length < 32) {
  throw new Error('JWT_SECRET ən azı 32 simvol olmalıdır (README-də yaratma qaydasına baxın)');
}

const nodeEnv = process.env.NODE_ENV?.trim() || 'development';

export const env = {
  nodeEnv,
  isProduction: nodeEnv === 'production',
  isTest: nodeEnv === 'test',
  port: Number(process.env.PORT) || 5000,
  mongoUri: required('MONGO_URI'),
  jwtSecret,
  // İstifadə olunduqca yenilənir (middleware/auth.ts): yalnız 30 gün açılmayan sessiya bitir
  jwtExpiresIn: '30d' as const,
  // Vergüllə ayrılmış icazəli frontend ünvanları
  clientOrigins: (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  // Server reverse proxy (Render, Railway, Nginx) arxasındadırsa 1 qoyun
  trustProxy: Number(process.env.TRUST_PROXY) || 0,
  // Fayl yükləmə (Cloudinary). Üçü də yoxdursa fayl əlavə etmək söndürülür, qalan hər şey işləyir.
  cloudinary: cloudinaryConfig(),
  // Telefon/brauzer bildirişləri (Web Push). Açarlar yoxdursa söndürülür, tətbiqdaxili bildirişlər işləyir.
  vapid: vapidConfig(),
  // Xarici planlayıcının (cron-job.org və s.) daxili əməliyyatları işə salması üçün gizli açar. Boşsa endpoint söndürülür.
  cronSecret: cronSecret(),
};

function cronSecret() {
  const value = process.env.CRON_SECRET?.trim();
  if (!value) return null;
  if (value.length < 32) throw new Error('CRON_SECRET ən azı 32 simvol olmalıdır');
  return value;
}

function vapidConfig() {
  const publicKey = process.env.VAPID_PUBLIC_KEY?.trim();
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim();
  if (!publicKey && !privateKey) return null;
  if (!publicKey || !privateKey) {
    throw new Error('VAPID_PUBLIC_KEY və VAPID_PRIVATE_KEY birlikdə təyin olunmalıdır');
  }
  // Push xidməti problem olanda kimə müraciət edəcəyini bilsin: mailto: və ya https ünvanı
  const origin = (process.env.CLIENT_ORIGIN || '').split(',')[0]?.trim();
  const subject = process.env.VAPID_SUBJECT?.trim() || (origin?.startsWith('https://') ? origin : 'mailto:admin@example.com');
  return { publicKey, privateKey, subject };
}

function cloudinaryConfig() {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();
  if (!cloudName && !apiKey && !apiSecret) return null;
  if (!cloudName || !apiKey || !apiSecret) {
    throw new Error('CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY və CLOUDINARY_API_SECRET birlikdə təyin olunmalıdır');
  }
  return { cloudName, apiKey, apiSecret };
}
