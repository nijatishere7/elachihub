import { Router, type Response } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import User, { type UserDoc } from '../models/User';
import MentorInvite from '../models/MentorInvite';
import { protect, signToken, currentUser, type AuthRequest } from '../middleware/auth';
import { HttpError, parse } from '../utils/http';
import { timingSafeEqual } from 'node:crypto';
import {
  generateUniqueInviteCode,
  hashCode,
  normalizeCode,
  RESET_CODE_MAX_ATTEMPTS,
} from '../utils/codes';
import { publicUser } from '../utils/serializers';
import { notify } from '../services/notifications';

const router = Router();

const BCRYPT_ROUNDS = 12;
// İstifadəçi tapılmadıqda da bcrypt müqayisəsi aparılır ki, cavab vaxtından e-poçtun mövcudluğu bilinməsin
const DUMMY_HASH = bcrypt.hashSync('elachihub-timing-dummy', BCRYPT_ROUNDS);

export const emailSchema = z
  .string({ message: 'E-poçt daxil edin' })
  .trim()
  .toLowerCase()
  .pipe(z.email({ message: 'E-poçt ünvanı düzgün deyil' }))
  .refine((v) => v.length <= 254, { message: 'E-poçt ünvanı çox uzundur' });

const passwordSchema = z
  .string({ message: 'Şifrə daxil edin' })
  .min(8, { message: 'Şifrə ən azı 8 simvol olmalıdır' })
  .max(128, { message: 'Şifrə ən çox 128 simvol ola bilər' });

const codeSchema = z
  .string({ message: 'Kodu daxil edin' })
  .trim()
  .min(1, { message: 'Kodu daxil edin' })
  .max(40, { message: 'Kod yanlışdır' })
  .transform(normalizeCode);

export const fullNameSchema = z
  .string({ message: 'Ad soyad daxil edin' })
  .trim()
  .min(3, { message: 'Ad soyad ən azı 3 simvol olmalıdır' })
  .max(80, { message: 'Ad soyad çox uzundur' });

const registerSchema = z.object({
  fullName: fullNameSchema,
  email: emailSchema,
  password: passwordSchema,
  role: z.enum(['mentor', 'mentee'], { message: 'Rol yanlışdır' }),
  // Mentor üçün: koordinatorun verdiyi birdəfəlik dəvət kodu (MNT-...)
  // Menti üçün: mentorun qrup kodu (ELC-...)
  code: codeSchema,
});

const loginSchema = z.object({
  email: z.string({ message: 'E-poçt daxil edin' }).trim().toLowerCase().max(254),
  password: z.string({ message: 'Şifrə daxil edin' }).max(128),
});

const changePasswordSchema = z.object({
  currentPassword: z.string({ message: 'Hazırkı şifrəni daxil edin' }).max(128),
  newPassword: passwordSchema,
});

const joinMentorSchema = z.object({ code: codeSchema });

const resetPasswordSchema = z.object({
  email: z.string({ message: 'E-poçt daxil edin' }).trim().toLowerCase().max(254),
  code: codeSchema,
  newPassword: passwordSchema,
});

/** Bütün uğursuz hallarda eyni cavab: e-poçtun qeydiyyatda olub-olmadığı bilinməsin */
const INVALID_RESET = 'E-poçt və ya kod yanlışdır, ya da kodun vaxtı bitib. Mentorunuzdan yeni kod istəyin';

const sameHash = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

const INVALID_CODE = 'Kod yanlışdır və ya vaxtı bitib';

const authResponse = async (res: Response, user: UserDoc, status = 200) => {
  res.status(status).json({ token: signToken(user), user: await publicUser(user) });
};

// Qeydiyyat
router.post('/register', async (req, res) => {
  const { fullName, email, password, role, code } = parse(registerSchema, req.body);

  // Əvvəl kod yoxlanılır: e-poçtun qeydiyyatda olub-olmadığını yalnız etibarlı kodu olan biri öyrənə bilər
  const codeValid =
    role === 'mentor'
      ? await MentorInvite.exists({ codeHash: hashCode(code), usedAt: null, expiresAt: { $gt: new Date() } })
      : await User.exists({ role: 'mentor', inviteCode: code, deactivatedAt: null });
  if (!codeValid) throw new HttpError(400, INVALID_CODE);

  if (await User.exists({ email })) {
    throw new HttpError(409, 'Bu e-poçt ilə artıq hesab mövcuddur');
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

  if (role === 'mentor') {
    // Dəvət kodunu atomik şəkildə "istifadə olunmuş" kimi qeyd edirik ki, eyni kod iki dəfə işləməsin
    const invite = await MentorInvite.findOneAndUpdate(
      { codeHash: hashCode(code), usedAt: null, expiresAt: { $gt: new Date() } },
      { $set: { usedAt: new Date() } },
      { returnDocument: 'after' }
    );
    if (!invite) throw new HttpError(400, INVALID_CODE);

    try {
      const user = await User.create({
        fullName,
        email,
        passwordHash,
        role: 'mentor',
        inviteCode: await generateUniqueInviteCode(),
      });
      invite.usedBy = user._id;
      await invite.save();
      await authResponse(res, user, 201);
    } catch (err) {
      // Hesab yaradılmadısa, kod yenidən istifadə oluna bilsin
      await MentorInvite.updateOne({ _id: invite._id }, { $set: { usedAt: null } });
      throw err;
    }
    return;
  }

  const mentor = await User.findOne({ role: 'mentor', inviteCode: code, deactivatedAt: null });
  if (!mentor) throw new HttpError(400, INVALID_CODE);

  const user = await User.create({
    fullName,
    email,
    passwordHash,
    role: 'mentee',
    mentorId: mentor._id,
    mentorLinkStatus: 'pending',
  });
  await notify([mentor._id], 'join_request', `${user.fullName} qrupunuza qoşulmaq istəyir`);
  await authResponse(res, user, 201);
});

// Giriş
router.post('/login', async (req, res) => {
  const { email, password } = parse(loginSchema, req.body);

  const user = await User.findOne({ email });
  const ok = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !ok) {
    throw new HttpError(401, 'E-poçt və ya şifrə yanlışdır');
  }
  if (user.deactivatedAt) {
    throw new HttpError(403, 'Hesabınız bağlanıb. Proqram koordinatoruna müraciət edin');
  }

  await authResponse(res, user);
});

// Mentorun verdiyi kodla yeni şifrə qoymaq (giriş tələb olunmur). Uğurlu olanda bütün köhnə sessiyalar bağlanır.
router.post('/reset-password', async (req, res) => {
  const { email, code, newPassword } = parse(resetPasswordSchema, req.body);
  const user = await User.findOne({ email });
  if (!user?.resetCodeHash || !user.resetCodeExpiresAt || user.resetCodeExpiresAt.getTime() < Date.now()) {
    throw new HttpError(400, INVALID_RESET);
  }

  if (!sameHash(user.resetCodeHash, hashCode(code))) {
    // Kodu təxmin etməyə imkan verməmək üçün bir neçə səhvdən sonra kod yanır
    user.resetCodeAttempts += 1;
    if (user.resetCodeAttempts >= RESET_CODE_MAX_ATTEMPTS) {
      user.resetCodeHash = null;
      user.resetCodeExpiresAt = null;
    }
    await user.save();
    throw new HttpError(400, INVALID_RESET);
  }
  if (user.deactivatedAt) {
    throw new HttpError(403, 'Hesabınız bağlanıb. Proqram koordinatoruna müraciət edin');
  }

  user.passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
  user.mustChangePassword = false;
  user.tokenVersion += 1;
  user.resetCodeHash = null;
  user.resetCodeExpiresAt = null;
  user.resetCodeAttempts = 0;
  await user.save();

  await authResponse(res, user);
});

// Hazırkı istifadəçi
router.get('/me', protect, async (req: AuthRequest, res) => {
  res.json(await publicUser(currentUser(req)));
});

// Şifrəni dəyiş (bütün köhnə sessiyalar etibarsız olur)
router.post('/change-password', protect, async (req: AuthRequest, res) => {
  const user = currentUser(req);
  const { currentPassword, newPassword } = parse(changePasswordSchema, req.body);

  if (!(await bcrypt.compare(currentPassword, user.passwordHash))) {
    throw new HttpError(400, 'Hazırkı şifrə yanlışdır');
  }
  if (currentPassword === newPassword) {
    throw new HttpError(400, 'Yeni şifrə köhnəsindən fərqli olmalıdır');
  }

  user.passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
  user.mustChangePassword = false;
  user.tokenVersion += 1;
  await user.save();

  await authResponse(res, user);
});

// Menti: mentorun qrup koduna qoşulma sorğusu (yeni mentora keçid də daxil olmaqla)
router.post('/join-mentor', protect, async (req: AuthRequest, res) => {
  const user = currentUser(req);
  if (user.role !== 'mentee') {
    throw new HttpError(403, 'Bu əməliyyat yalnız mentilər üçündür');
  }
  if (user.mustChangePassword) {
    throw new HttpError(403, 'Davam etmək üçün şifrənizi dəyişin', 'PASSWORD_CHANGE_REQUIRED');
  }

  const { code } = parse(joinMentorSchema, req.body);
  const mentor = await User.findOne({ role: 'mentor', inviteCode: code, deactivatedAt: null });
  if (!mentor) throw new HttpError(400, INVALID_CODE);

  if (user.mentorId?.equals(mentor._id) && user.mentorLinkStatus !== 'none') {
    throw new HttpError(400, 'Artıq bu mentora qoşulmusunuz və ya sorğunuz gözləmədədir');
  }

  const oldMentorId = user.mentorLinkStatus !== 'none' ? user.mentorId : null;
  user.mentorId = mentor._id;
  user.mentorLinkStatus = 'pending';
  await user.save();
  await notify([mentor._id], 'join_request', `${user.fullName} qrupunuza qoşulmaq istəyir`);
  if (oldMentorId && !oldMentorId.equals(mentor._id)) {
    await notify([oldMentorId], 'mentee_left', `${user.fullName} başqa mentora keçdi və qrupunuzdan çıxdı`);
  }

  res.json(await publicUser(user));
});

export default router;
