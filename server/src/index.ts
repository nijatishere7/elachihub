import { env } from './config/env';
import { connectDB } from './config/db';
import { runMigrations } from './config/migrations';
import { createApp } from './app';
import { startReminderScheduler } from './services/reminders';

const start = async () => {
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
