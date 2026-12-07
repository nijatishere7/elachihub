import User from '../models/User';
import PushSubscription from '../models/PushSubscription';
import { requireArg, runCli } from './_cli';

const USAGE = 'npm run deactivate-user -- --email ad@example.com [--undo]';

/** Hesabı silmədən bağlayır: giriş qadağan olur, tapşırıq və icra tarixçəsi qalır */
runCli(USAGE, { email: { type: 'string' }, undo: { type: 'boolean' } }, async (values) => {
  const email = requireArg(values, 'email', USAGE).toLowerCase();
  const user = await User.findOne({ email });
  if (!user) throw new Error(`${email} ilə istifadəçi tapılmadı`);

  if (values.undo) {
    if (!user.deactivatedAt) throw new Error('Hesab onsuz da aktivdir');
    user.deactivatedAt = null;
    await user.save();
    const hint = user.role === 'mentee' ? ' Menti yenidən qrup kodu ilə mentora qoşulmalıdır.' : '';
    console.log(`\n${user.fullName} (${user.email}) hesabı yenidən aktivdir.${hint}\n`);
    return;
  }

  if (user.deactivatedAt) throw new Error('Hesab artıq bağlıdır');
  if (user.role === 'mentor') {
    const count = await User.countDocuments({ role: 'mentee', mentorId: user._id, mentorLinkStatus: { $in: ['pending', 'approved'] } });
    if (count > 0) {
      throw new Error(
        `Mentorun ${count} mentisi var. Əvvəlcə onları köçürün: npm run transfer-mentees -- --from ${user.email} --to <yeni mentor>`
      );
    }
  } else {
    // Menti mentorun siyahılarından çıxır; icra sənədləri silinmir
    user.mentorId = null;
    user.mentorLinkStatus = 'none';
  }
  user.deactivatedAt = new Date();
  // Bağlı hesabın cihazlarına bildiriş getməsin (açılanda istifadəçi yenidən yazılır)
  await PushSubscription.deleteMany({ userId: user._id });
  user.tokenVersion += 1; // açıq sessiyalar dərhal bağlanır
  await user.save();
  console.log(`\n${user.fullName} (${user.email}) hesabı bağlandı. Geri açmaq: npm run deactivate-user -- --email ${user.email} --undo\n`);
});
