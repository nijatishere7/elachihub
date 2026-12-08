import { readFile } from 'node:fs/promises';
import { env } from '../config/env';
import { importDatabase, readBackup } from '../services/backup';
import { requireArg, runCli } from './_cli';

const USAGE = 'npm run restore -- --file <yol> [--yes]';

const targetHost = (): string => {
  try {
    return new URL(env.mongoUri).host;
  } catch {
    return '(naməlum)';
  }
};

// Ehtiyat nüsxəsini bazaya geri yükləyir. --yes olmadan yalnız nə ediləcəyini göstərir.
runCli(USAGE, { file: { type: 'string' }, yes: { type: 'boolean' } }, async (values) => {
  const data = await readFile(requireArg(values, 'file', USAGE));
  const { meta } = readBackup(data);

  console.log(`\nNüsxə tarixi: ${meta.createdAt}`);
  console.log(`Hədəf baza: ${targetHost()}`);
  for (const [name, n] of Object.entries(meta.counts)) console.log(`  ${name}: ${n}`);

  if (!values.yes) {
    console.log('\nDiqqət: bu kolleksiyaların indiki məzmunu silinib fayldakı ilə əvəz olunacaq. Geri qaytarmaq olmur.');
    console.log('Əvvəlcə "npm run backup" ilə indiki vəziyyəti saxlayın, sonra əmri --yes ilə təkrarlayın.\n');
    return;
  }

  const counts = await importDatabase(data);
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  console.log(`\nBərpa olundu: ${Object.keys(counts).length} kolleksiya, ${total} sənəd.\n`);
});
