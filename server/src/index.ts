import { env } from './config/env';
import { connectDB } from './config/db';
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

  createApp().listen(env.port, () => {
    console.log(`Server http://localhost:${env.port} ünvanında işləyir`);
  });
  startReminderScheduler();
};

start().catch((err) => {
  console.error('Server başladıla bilmədi:', err instanceof Error ? err.message : err);
  process.exit(1);
});
