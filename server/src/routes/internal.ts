import { Router } from 'express';
import { timingSafeEqual } from 'node:crypto';
import { env } from '../config/env';
import { HttpError } from '../utils/http';
import { runDeadlineReminders } from '../services/reminders';

/**
 * Xarici planlayıcı üçün: pulsuz Render serveri boş qalanda yatır və daxili taymer işləmir.
 * cron-job.org bu ünvanı 10 dəqiqədən bir çağırır: server oyanır və xatırlatmalar yoxlanılır.
 * Təkrar çağırış zərərsizdir: hər xatırlatma atomik qeyd olunur, iki dəfə getmir.
 */
const router = Router();

const authorized = (header: string | undefined): boolean => {
  const secret = env.cronSecret;
  const given = header?.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!secret || !given || given.length !== secret.length) return false;
  return timingSafeEqual(Buffer.from(given), Buffer.from(secret));
};

router.post('/reminders', async (req, res) => {
  // Açar qurulmayıbsa və ya səhvdirsə: endpointin mövcudluğunu göstərmirik
  if (!authorized(req.get('authorization'))) throw new HttpError(404, 'Tapılmadı');
  const sent = await runDeadlineReminders();
  res.json({ ok: true, sent });
});

export default router;
