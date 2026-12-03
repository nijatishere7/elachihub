import bcrypt from 'bcryptjs';
import User from '../models/User';
import { generateTempPassword } from '../utils/codes';
import { requireArg, runCli } from './_cli';

const USAGE = 'npm run reset-password -- --email ad@example.com';

runCli(USAGE, { email: { type: 'string' } }, async (values) => {
  const email = requireArg(values, 'email', USAGE).toLowerCase();
  const user = await User.findOne({ email });
  if (!user) throw new Error(`${email} ilə istifadəçi tapılmadı`);

  const tempPassword = generateTempPassword();
  user.passwordHash = await bcrypt.hash(tempPassword, 12);
  user.mustChangePassword = true;
  user.tokenVersion += 1; // bütün açıq sessiyalar bağlanır
  await user.save();

  console.log(`\n${user.fullName} (${user.email}) üçün müvəqqəti şifrə: ${tempPassword}`);
  console.log('İstifadəçi ilk girişdə şifrəsini dəyişməyə məcbur olacaq.\n');
});
