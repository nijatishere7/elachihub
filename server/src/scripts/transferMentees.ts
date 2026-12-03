import User from '../models/User';
import { requireArg, runCli } from './_cli';

const USAGE = 'npm run transfer-mentees -- --from kohne-mentor@example.com --to yeni-mentor@example.com';

runCli(USAGE, { from: { type: 'string' }, to: { type: 'string' } }, async (values) => {
  const fromEmail = requireArg(values, 'from', USAGE).toLowerCase();
  const toEmail = requireArg(values, 'to', USAGE).toLowerCase();

  const [from, to] = await Promise.all([
    User.findOne({ email: fromEmail, role: 'mentor' }),
    User.findOne({ email: toEmail, role: 'mentor' }),
  ]);
  if (!from) throw new Error(`${fromEmail} ilə mentor tapılmadı`);
  if (!to) throw new Error(`${toEmail} ilə mentor tapılmadı`);
  if (from._id.equals(to._id)) throw new Error('Mentorlar eyni ola bilməz');

  // Təsdiqlənmiş mentilər təsdiqlənmiş qalır, gözləyənlər gözləmədə qalır
  const res = await User.updateMany(
    { role: 'mentee', mentorId: from._id, mentorLinkStatus: { $in: ['pending', 'approved'] } },
    { $set: { mentorId: to._id } }
  );

  console.log(`\n${res.modifiedCount} menti ${from.fullName} → ${to.fullName} mentoruna köçürüldü.`);
  console.log('Qeyd: köhnə mentorun verdiyi tapşırıqlar köçürülmür, yeni mentor yeni tapşırıqlar təyin edir.\n');
});
