import User from '../models/User';
import { ensureProgressForNewMentee } from '../services/progress';
import { requireArg, runCli } from './_cli';

const USAGE =
  'npm run transfer-mentees -- --from kohne-mentor@example.com --to yeni-mentor@example.com   |   ' +
  'npm run transfer-mentees -- --mentee menti@example.com --to yeni-mentor@example.com';

runCli(USAGE, { from: { type: 'string' }, to: { type: 'string' }, mentee: { type: 'string' } }, async (values) => {
  const toEmail = requireArg(values, 'to', USAGE).toLowerCase();
  const to = await User.findOne({ email: toEmail, role: 'mentor', deactivatedAt: null });
  if (!to) throw new Error(`${toEmail} ilə aktiv mentor tapılmadı`);

  // Bir mentini köçürmək
  if (typeof values.mentee === 'string') {
    const email = requireArg(values, 'mentee', USAGE).toLowerCase();
    const mentee = await User.findOne({ email, role: 'mentee' });
    if (!mentee) throw new Error(`${email} ilə menti tapılmadı`);
    if (mentee.mentorId?.equals(to._id)) throw new Error('Menti artıq bu mentorun qrupundadır');
    // Mentoru olmayan menti birbaşa təsdiqlənmiş kimi əlavə olunur; gözləyən gözləmədə qalır
    const status = mentee.mentorLinkStatus === 'pending' ? 'pending' : 'approved';
    mentee.mentorId = to._id;
    mentee.mentorLinkStatus = status;
    await mentee.save();
    if (status === 'approved') await ensureProgressForNewMentee(to._id, mentee._id);
    console.log(`\n${mentee.fullName} → ${to.fullName} mentoruna köçürüldü (${status === 'approved' ? 'təsdiqlənmiş' : 'təsdiq gözləyir'}).\n`);
    return;
  }

  const fromEmail = requireArg(values, 'from', USAGE).toLowerCase();
  const from = await User.findOne({ email: fromEmail, role: 'mentor' });
  if (!from) throw new Error(`${fromEmail} ilə mentor tapılmadı`);
  if (from._id.equals(to._id)) throw new Error('Mentorlar eyni ola bilməz');

  // Təsdiqlənmiş mentilər təsdiqlənmiş qalır, gözləyənlər gözləmədə qalır
  const approved = await User.find({ role: 'mentee', mentorId: from._id, mentorLinkStatus: 'approved' }).select('_id');
  const res = await User.updateMany(
    { role: 'mentee', mentorId: from._id, mentorLinkStatus: { $in: ['pending', 'approved'] } },
    { $set: { mentorId: to._id } }
  );
  // Yeni mentorun mövcud qrup tapşırıqları köçürülən təsdiqlənmiş mentilərə də aid olur (xatırlatmalar üçün)
  for (const m of approved) {
    await ensureProgressForNewMentee(to._id, m._id);
  }

  console.log(`\n${res.modifiedCount} menti ${from.fullName} → ${to.fullName} mentoruna köçürüldü.`);
  console.log('Qeyd: köhnə mentorun verdiyi tapşırıqlar köçürülmür, yeni mentor yeni tapşırıqlar təyin edir.\n');
});
