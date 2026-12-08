import { updateUser } from '../services/updateUser';
import { requireArg, runCli } from './_cli';

const USAGE = 'npm run update-user -- --email ad@example.com [--name "Yeni Ad"] [--new-email yeni@example.com] [--yes]';
const LABELS = { fullName: 'Ad soyad', email: 'E-poçt' };

// Ad və ya e-poçtdakı səhvi düzəldir. Sessiyalar açıq qalır: istifadəçi növbəti girişdə yeni e-poçtla daxil olur.
runCli(
  USAGE,
  { email: { type: 'string' }, name: { type: 'string' }, 'new-email': { type: 'string' }, yes: { type: 'boolean' } },
  async (values) => {
    const email = requireArg(values, 'email', USAGE);
    const fullName = typeof values.name === 'string' ? values.name : undefined;
    const newEmail = typeof values['new-email'] === 'string' ? values['new-email'] : undefined;
    if (fullName === undefined && newEmail === undefined) throw new Error(`--name və ya --new-email verin.\nİstifadə: ${USAGE}`);

    const changes = await updateUser(email, { fullName, email: newEmail }, !!values.yes);
    if (changes.length === 0) {
      console.log('\nDəyişiklik yoxdur: dəyərlər onsuz da belədir.\n');
      return;
    }
    console.log('');
    for (const c of changes) console.log(`${LABELS[c.field]}: ${c.from} → ${c.to}`);
    console.log(values.yes ? '\nYadda saxlanıldı.\n' : '\nTətbiq etmək üçün əmri --yes ilə təkrarlayın.\n');
  }
);
