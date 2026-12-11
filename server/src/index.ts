import { env } from './config/env';
import { connectDB, disconnectDB } from './config/db';
import { runMigrations } from './config/migrations';
import { createApp } from './app';
import { startReminderScheduler } from './services/reminders';

const start = async () => {
  // Proxy arxasında TRUST_PROXY olmasa, bütün istifadəçilər bir IP sayılır və giriş limiti hamını bloklayır
  if (env.isProduction && !process.env.TRUST_PROXY?.trim()) {
    throw new Error('TRUST_PROXY təyin olunmayıb: Render/Railway/Nginx arxasında 1, birbaşa internetə açıq serverdə 0 yazın');
  }
  await connectDB();
  console.log('MongoDB bağlantısı uğurludur');
  await runMigrations();

  const server = createApp().listen(env.port, () => {
    console.log(`Server http://localhost:${env.port} ünvanında işləyir`);
  });
  const scheduler = startReminderScheduler();

  // Render yeni versiyanı yayanda SIGTERM göndərir: yeni sorğu qəbul etmə, işdə olanları bitir, sonra çıx
  const shutdown = (signal: string) => {
    console.log(`${signal} alındı, server dayandırılır`);
    clearInterval(scheduler);
    setTimeout(() => process.exit(1), 10_000).unref();
    server.close(() => {
      disconnectDB().finally(() => process.exit(0));
    });
    server.closeIdleConnections();
  };
  process.once('SIGTERM', shutdown);
  process.once('SIGINT', shutdown);
};

start().catch((err) => {
  console.error('Server başladıla bilmədi:', err instanceof Error ? err.message : err);
  process.exit(1);
});
