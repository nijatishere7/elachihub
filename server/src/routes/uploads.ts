import { Router } from 'express';
import { z } from 'zod';
import { protect, requirePasswordChanged, currentUser, type AuthRequest } from '../middleware/auth';
import { HttpError, parse } from '../utils/http';
import { storage } from '../services/storage';
import { checkSize, formatsFor, newPublicId, ruleFor, uploadConfig } from '../services/attachments';

const router = Router();
router.use(protect, requirePasswordChanged);

const signSchema = z.object({
  name: z.string({ message: 'Fayl adı yoxdur' }).trim().min(1).max(200),
  size: z.number({ message: 'Fayl ölçüsü yoxdur' }).int().min(1, { message: 'Fayl boşdur' }),
  mime: z.string().max(150).optional().default(''),
});

// Qaydalar və xidmətin aktiv olub-olmaması (forma yükləmədən əvvəl yoxlayır)
router.get('/config', (_req, res) => {
  res.json(uploadConfig());
});

// Bir fayl üçün imzalı yükləmə icazəsi: brauzer faylı birbaşa Cloudinary-yə göndərir.
// Real ölçü və format tapşırığa/təhvilə bağlananda Cloudinary-dən yenidən yoxlanılır.
router.post('/sign', (req: AuthRequest, res) => {
  const user = currentUser(req);
  const { name, size, mime } = parse(signSchema, req.body);
  const { ext, kind } = ruleFor(name, mime);
  checkSize(name, kind, size);
  if (!storage.enabled) throw new HttpError(503, 'Fayl yükləmə hələ aktiv deyil');

  const publicId = newPublicId(user._id, ext, kind);
  res.json({ publicId, kind, ...storage.signUpload(publicId, kind, formatsFor(kind)) });
});

export default router;
