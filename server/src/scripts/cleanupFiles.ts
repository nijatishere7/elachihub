import { storage } from '../services/storage';
import { deleteFiles, findOrphanFiles } from '../services/cleanup';
import { runCli } from './_cli';

const USAGE = 'npm run cleanup-files [-- --yes]';

// Yüklənib, amma forma göndərilmədiyi (və ya alınmadığı) üçün heç yerə bağlanmamış faylları silir.
// Eyni iş gündə bir dəfə POST /api/internal/cleanup-files ilə avtomatik də görülə bilər (README).
runCli(USAGE, { yes: { type: 'boolean' } }, async (values) => {
  if (!storage.enabled) throw new Error('Cloudinary ayarları (CLOUDINARY_*) yoxdur');

  const orphans = await findOrphanFiles();
  console.log(`\nHeç yerdə istifadə olunmayan fayllar (24 saatdan köhnə): ${orphans.length}`);
  if (orphans.length === 0 || !values.yes) {
    if (orphans.length > 0) console.log('Silmək üçün əmri --yes ilə təkrarlayın.\n');
    return;
  }

  const { deleted, failed } = await deleteFiles(orphans);
  console.log(`Silindi: ${deleted}, alınmadı: ${failed}\n`);
});
