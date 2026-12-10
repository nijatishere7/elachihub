import { Router } from 'express';
import type { Types } from 'mongoose';
import User, { type MentorLinkStatus } from '../models/User';
import { protect, requirePasswordChanged, requireRole, currentUser, type AuthRequest } from '../middleware/auth';
import { HttpError, objectId, parse } from '../utils/http';
import { generateCode, generateUniqueInviteCode, hashCode, RESET_CODE_TTL_MS } from '../utils/codes';
import { ensureProgressForNewMentee } from '../services/progress';
import { notify } from '../services/notifications';

const router = Router();

router.use(protect, requirePasswordChanged, requireRole('mentor'));

const toSummary = (u: { _id: unknown; fullName: string; email: string; updatedAt: Date }) => ({
  id: String(u._id),
  fullName: u.fullName,
  email: u.email,
  since: u.updatedAt,
});

// Mentorun mentiləri: təsdiq gözləyənlər və təsdiqlənmişlər
router.get('/mentees', async (req: AuthRequest, res) => {
  const mentor = currentUser(req);
  const mentees = await User.find({
    role: 'mentee',
    mentorId: mentor._id,
    mentorLinkStatus: { $in: ['pending', 'approved'] },
  })
    .select('fullName email mentorLinkStatus updatedAt')
    .sort({ fullName: 1 });

  res.json({
    pending: mentees.filter((m) => m.mentorLinkStatus === 'pending').map(toSummary),
    approved: mentees.filter((m) => m.mentorLinkStatus === 'approved').map(toSummary),
  });
});

const findMyMentee = async (mentorId: Types.ObjectId, menteeId: string, statuses: MentorLinkStatus[]) => {
  const mentee = await User.findOne({
    _id: menteeId,
    role: 'mentee',
    mentorId,
    mentorLinkStatus: { $in: statuses },
  });
  if (!mentee) throw new HttpError(404, 'Menti tapılmadı');
  return mentee;
};

// Qoşulma sorğusunu təsdiqlə
router.post('/mentees/:id/approve', async (req: AuthRequest, res) => {
  const mentor = currentUser(req);
  const mentee = await findMyMentee(mentor._id, parse(objectId, req.params.id), ['pending']);
  mentee.mentorLinkStatus = 'approved';
  await mentee.save();
  // Mövcud qrup tapşırıqları yeni mentiyə də aid olur (xatırlatmalar və hesabat üçün)
  await ensureProgressForNewMentee(mentor._id, mentee._id);
  await notify([mentee._id], 'join_approved', `${mentor.fullName} qoşulma sorğunuzu təsdiqlədi. Xoş gəldiniz!`);
  res.json({ id: mentee._id.toString(), status: mentee.mentorLinkStatus });
});

// Qoşulma sorğusunu rədd et
router.post('/mentees/:id/reject', async (req: AuthRequest, res) => {
  const mentor = currentUser(req);
  const mentee = await findMyMentee(mentor._id, parse(objectId, req.params.id), ['pending']);
  mentee.mentorId = null;
  mentee.mentorLinkStatus = 'none';
  await mentee.save();
  await notify([mentee._id], 'join_rejected', `${mentor.fullName} qoşulma sorğunuzu qəbul etmədi. Başqa qrup kodu ilə yenidən müraciət edə bilərsiniz`);
  res.json({ id: mentee._id.toString(), status: mentee.mentorLinkStatus });
});

// Mentini qrupdan çıxar (tapşırıq tarixçəsi silinmir, sadəcə giriş bağlanır)
router.delete('/mentees/:id', async (req: AuthRequest, res) => {
  const mentor = currentUser(req);
  const mentee = await findMyMentee(mentor._id, parse(objectId, req.params.id), ['pending', 'approved']);
  const wasApproved = mentee.mentorLinkStatus === 'approved';
  mentee.mentorId = null;
  mentee.mentorLinkStatus = 'none';
  await mentee.save();
  await notify(
    [mentee._id],
    wasApproved ? 'removed_from_group' : 'join_rejected',
    wasApproved
      ? `${mentor.fullName} sizi qrupdan çıxardı. Yeni qrup kodu ilə başqa mentora qoşula bilərsiniz`
      : `${mentor.fullName} qoşulma sorğunuzu qəbul etmədi. Başqa qrup kodu ilə yenidən müraciət edə bilərsiniz`
  );
  res.json({ id: mentee._id.toString(), status: mentee.mentorLinkStatus });
});

// Mentinin şifrəsini unutduğu halda: birdəfəlik sıfırlama kodu. Mentor kodu mentiyə özü çatdırır (e-poçt yoxdur).
// Kod şifrə deyil: yeni şifrəni menti özü qoyur, mentor onu bilmir.
router.post('/mentees/:id/reset-code', async (req: AuthRequest, res) => {
  const mentor = currentUser(req);
  const mentee = await findMyMentee(mentor._id, parse(objectId, req.params.id), ['approved']);
  if (mentee.deactivatedAt) throw new HttpError(400, 'Bu hesab bağlanıb');

  const code = generateCode('RST');
  const expiresAt = new Date(Date.now() + RESET_CODE_TTL_MS);
  mentee.resetCodeHash = hashCode(code);
  mentee.resetCodeExpiresAt = expiresAt;
  mentee.resetCodeAttempts = 0;
  await mentee.save();

  // Menti xəbərdar olsun: istəməyibsə, mentoru ilə danışa bilər
  await notify(
    [mentee._id],
    'password_reset',
    `${mentor.fullName} sizin üçün şifrə sıfırlama kodu yaratdı. Siz istəməmisinizsə, mentorunuzla əlaqə saxlayın`
  );
  res.status(201).json({ code, expiresAt });
});

// Qrup kodunu yenilə (köhnə kod dərhal etibarsız olur, mövcud mentilərə təsir etmir)
router.post('/invite-code/rotate', async (req: AuthRequest, res) => {
  const mentor = currentUser(req);
  mentor.inviteCode = await generateUniqueInviteCode();
  await mentor.save();
  res.json({ inviteCode: mentor.inviteCode });
});

export default router;
