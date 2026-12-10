import { mkdir, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { exportDatabase } from '../services/backup';
import { runCli } from './_cli';

const USAGE = 'npm run backup [-- --out <qovluq>]';

// Bütün bazanı bir .json.gz faylına yazır (Atlas M0-da avtomatik ehtiyat nüsxəsi yoxdur)
runCli(USAGE, { out: { type: 'string' } }, async (values) => {
  // Standart: ev qovluğunda, layihədən kənarda. Layihə OneDrive kimi sinxron qovluqdadırsa, nüsxə (e-poçtlar, şifrə heşləri) buluda getməsin
  const dir = path.resolve(typeof values.out === 'string' ? values.out : path.join(os.homedir(), 'ElachiHub-backups'));
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
  const file = path.join(dir, `elachihub-backup-${stamp}.json.gz`);

  const { data, counts } = await exportDatabase();
  await mkdir(dir, { recursive: true });
  await writeFile(file, data);

  console.log('\nKolleksiyalar:');
  for (const [name, n] of Object.entries(counts)) console.log(`  ${name}: ${n}`);
  console.log(`\nYazıldı: ${file} (${(data.length / 1024).toFixed(1)} KB)\n`);
  if (/onedrive|dropbox|google ?drive|icloud/i.test(dir)) {
    console.log('DİQQƏT: qovluq bulud sinxronizasiyasındadır. Faylda bütün istifadəçi məlumatları şifrələnmədən saxlanılır.\n');
  }
});
