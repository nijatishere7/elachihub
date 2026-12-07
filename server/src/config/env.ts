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
  jwtExpiresIn: '7d' as const,
  // Vergüllə ayrılmış icazəli frontend ünvanları
  clientOrigins: (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  // Server reverse proxy (Render, Railway, Nginx) arxasındadırsa 1 qoyun
  trustProxy: Number(process.env.TRUST_PROXY) || 0,
  // Fayl yükləmə (Cloudinary). Üçü də yoxdursa fayl əlavə etmək söndürülür, qalan hər şey işləyir.
  cloudinary: cloudinaryConfig(),
};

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
