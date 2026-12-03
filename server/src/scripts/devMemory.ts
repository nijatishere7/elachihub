/**
 * Real bazaya toxunmadan sınaq/demo üçün: yaddaşdakı müvəqqəti MongoDB ilə serveri işə salır
 * və bir neçə mentor dəvət kodu çap edir. Server dayandıqda bütün məlumatlar silinir.
 *
 *   npm run dev:memory
 */
import { MongoMemoryServer } from 'mongodb-memory-server';
import { env } from '../config/env';
import { connectDB } from '../config/db';
import { createApp } from '../app';
import MentorInvite from '../models/MentorInvite';
import { generateCode, hashCode } from '../utils/codes';
import { startReminderScheduler } from '../services/reminders';

const main = async () => {
  const mongo = await MongoMemoryServer.create();
  // .env-dəki MONGO_URI istifadə OLUNMUR, yalnız yaddaşdakı baza
  await connectDB(mongo.getUri('elachihub_demo'));

  const codes: string[] = [];
  for (let i = 1; i <= 3; i++) {
    const code = generateCode('MNT');
    await MentorInvite.create({
      codeHash: hashCode(code),
      label: `Demo mentor ${i}`,
      expiresAt: new Date(Date.now() + 24 * 3600_000),
    });
    codes.push(code);
  }

  createApp().listen(env.port, () => {
    console.log(`\n[DEMO] Server http://localhost:${env.port} ünvanında (yaddaşdakı müvəqqəti baza ilə)`);
    console.log('[DEMO] Mentor dəvət kodları:', codes.join('  '));
    console.log('[DEMO] Server dayandıqda bütün məlumatlar silinir.\n');
  });
  startReminderScheduler();

  const stop = async () => {
    await mongo.stop();
    process.exit(0);
  };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
};

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
