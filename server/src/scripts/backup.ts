import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { exportDatabase } from '../services/backup';
import { runCli } from './_cli';

const USAGE = 'npm run backup [-- --out <qovluq>]';

// Bütün bazanı bir .json.gz faylına yazır (Atlas M0-da avtomatik ehtiyat nüsxəsi yoxdur)
runCli(USAGE, { out: { type: 'string' } }, async (values) => {
  const dir = path.resolve(typeof values.out === 'string' ? values.out : 'backups');
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
  const file = path.join(dir, `elachihub-backup-${stamp}.json.gz`);

  const { data, counts } = await exportDatabase();
  await mkdir(dir, { recursive: true });
  await writeFile(file, data);

  console.log('\nKolleksiyalar:');
  for (const [name, n] of Object.entries(counts)) console.log(`  ${name}: ${n}`);
  console.log(`\nYazıldı: ${file} (${(data.length / 1024).toFixed(1)} KB)\n`);
});
