import MentorInvite from '../models/MentorInvite';
import User from '../models/User';
import { generateCode, hashCode, normalizeCode } from '../utils/codes';
import { requireArg, runCli } from './_cli';

const USAGE =
  'npm run mentor-invite -- --name "Ad Soyad" [--days 7]   |   npm run mentor-invite -- --list   |   ' +
  'npm run mentor-invite -- --revoke MNT-XXXX-XXXX';

runCli(
  USAGE,
  {
    name: { type: 'string' },
    days: { type: 'string' },
    list: { type: 'boolean' },
    revoke: { type: 'string' },
  },
  async (values) => {
    if (typeof values.revoke === 'string') {
      // Kod səhv şəxsə göndərilibsə: istifadə olunmamış kodu dərhal etibarsız et
      const res = await MentorInvite.updateOne(
        { codeHash: hashCode(normalizeCode(values.revoke)), usedAt: null, expiresAt: { $gt: new Date() } },
        { $set: { expiresAt: new Date() } }
      );
      if (res.modifiedCount === 0) throw new Error('Aktiv (istifadə olunmamış) belə kod tapılmadı');
      console.log('\nKod ləğv edildi. Artıq onunla qeydiyyat mümkün deyil.\n');
      return;
    }

    if (values.list) {
      const invites = await MentorInvite.find().sort({ createdAt: -1 }).limit(50);
      if (invites.length === 0) {
        console.log('Hələ dəvət kodu yaradılmayıb.');
        return;
      }
      const users = await User.find({ _id: { $in: invites.map((i) => i.usedBy).filter(Boolean) } }).select('email');
      const emailOf = new Map(users.map((u) => [u._id.toString(), u.email]));
      console.table(
        invites.map((i) => ({
          Kimə: i.label,
          Yaradılıb: i.createdAt.toLocaleString('az-AZ'),
          Status: i.usedAt
            ? `İstifadə olunub (${emailOf.get(String(i.usedBy)) ?? '?'})`
            : i.expiresAt < new Date()
              ? 'Vaxtı bitib'
              : `Aktiv (${i.expiresAt.toLocaleDateString('az-AZ')} tarixinədək)`,
        }))
      );
      return;
    }

    const label = requireArg(values, 'name', USAGE);
    const days = values.days ? Number(values.days) : 7;
    if (!Number.isInteger(days) || days < 1 || days > 30) {
      throw new Error('--days 1 ilə 30 arasında tam ədəd olmalıdır');
    }

    const code = generateCode('MNT');
    const expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
    await MentorInvite.create({ codeHash: hashCode(code), label, expiresAt });

    console.log('\nMentor dəvət kodu yaradıldı');
    console.log('────────────────────────────');
    console.log(`Kimə:        ${label}`);
    console.log(`Kod:         ${code}`);
    console.log(`Etibarlıdır: ${expiresAt.toLocaleString('az-AZ')} tarixinədək, yalnız 1 dəfə`);
    console.log('\nKodu yalnız həmin şəxsə şəxsi mesajla göndərin. Kod bazada saxlanmır, yenidən göstərilə bilməz.\n');
  }
);
