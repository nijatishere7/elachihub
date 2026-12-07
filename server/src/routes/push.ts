import { Router } from 'express';
import { z } from 'zod';
import { protect, requirePasswordChanged, currentUser, type AuthRequest } from '../middleware/auth';
import { HttpError, parse } from '../utils/http';
import PushSubscription from '../models/PushSubscription';
import { isPushEndpoint, pusher } from '../services/push';

const router = Router();
router.use(protect, requirePasswordChanged);

/** Bir istifadəçinin ən çox neçə cihazı (köhnələr silinir) */
const MAX_DEVICES = 10;

const endpointSchema = z
  .string({ message: 'Abunəlik ünvanı yoxdur' })
  .max(1000)
  .refine(isPushEndpoint, { message: 'Abunəlik ünvanı qəbul olunmur' });

const subscribeSchema = z.object({
  endpoint: endpointSchema,
  keys: z.object(
    { p256dh: z.string().min(1).max(200), auth: z.string().min(1).max(100) },
    { message: 'Abunəlik açarları yoxdur' }
  ),
});

router.get('/config', (_req, res) => {
  res.json({ enabled: pusher.enabled, publicKey: pusher.publicKey });
});

// Bu cihazı bildirişlərə yaz. Eyni brauzerdə başqa hesab yazılıbsa, abunəlik indiki istifadəçiyə keçir.
router.post('/subscriptions', async (req: AuthRequest, res) => {
  const user = currentUser(req);
  if (!pusher.enabled) throw new HttpError(503, 'Bildirişlər hələ aktiv deyil');
  const { endpoint, keys } = parse(subscribeSchema, req.body);

  await PushSubscription.updateOne({ endpoint }, { $set: { userId: user._id, keys } }, { upsert: true });
  const extra = await PushSubscription.find({ userId: user._id }).sort({ updatedAt: -1 }).skip(MAX_DEVICES).select('_id');
  if (extra.length) await PushSubscription.deleteMany({ _id: { $in: extra.map((e) => e._id) } });

  res.status(201).json({ ok: true });
});

router.delete('/subscriptions', async (req: AuthRequest, res) => {
  const user = currentUser(req);
  const { endpoint } = parse(z.object({ endpoint: z.string().max(1000) }), req.body);
  await PushSubscription.deleteOne({ endpoint, userId: user._id });
  res.json({ ok: true });
});

export default router;
