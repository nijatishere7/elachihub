import { storage, type FileKind } from '../services/storage';
import { FOLDER, isFileUsed } from '../services/attachments';
import { runCli } from './_cli';

const USAGE = 'npm run cleanup-files [-- --yes]';
/** Təzə yüklənmiş, forması hələ göndərilməmiş fayllara toxunma */
const GRACE_MS = 24 * 3600 * 1000;
const KINDS: FileKind[] = ['image', 'video', 'raw'];

// Yüklənib, amma forma göndərilmədiyi (və ya alınmadığı) üçün heç yerə bağlanmamış faylları silir
runCli(USAGE, { yes: { type: 'boolean' } }, async (values) => {
  if (!storage.enabled) throw new Error('Cloudinary ayarları (CLOUDINARY_*) yoxdur');

  const cutoff = Date.now() - GRACE_MS;
  const orphans: { publicId: string; kind: FileKind }[] = [];
  for (const kind of KINDS) {
    for (const f of await storage.list(`${FOLDER}/`, kind)) {
      if (f.createdAt.getTime() > cutoff) continue;
      if (!(await isFileUsed(f.publicId))) orphans.push({ publicId: f.publicId, kind });
    }
  }

  console.log(`\nHeç yerdə istifadə olunmayan fayllar (24 saatdan köhnə): ${orphans.length}`);
  if (orphans.length === 0 || !values.yes) {
    if (orphans.length > 0) console.log('Silmək üçün əmri --yes ilə təkrarlayın.\n');
    return;
  }

  let failed = 0;
  for (const o of orphans) {
    await storage.destroy(o.publicId, o.kind).catch((err) => {
      failed++;
      console.error('Silinmədi:', o.publicId, err);
    });
  }
  console.log(`Silindi: ${orphans.length - failed}, alınmadı: ${failed}\n`);
});
