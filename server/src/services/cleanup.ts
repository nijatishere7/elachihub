import { storage, type FileKind } from './storage';
import { FOLDER, isFileUsed } from './attachments';

/** Təzə yüklənmiş, forması hələ göndərilməmiş fayllara toxunma */
export const ORPHAN_GRACE_MS = 24 * 3600 * 1000;
const KINDS: FileKind[] = ['image', 'video', 'raw'];

export interface OrphanFile {
  publicId: string;
  kind: FileKind;
}

/** Yüklənib, amma heç bir tapşırıq və ya təhvilə bağlanmamış, 24 saatdan köhnə fayllar */
export const findOrphanFiles = async (now = Date.now()): Promise<OrphanFile[]> => {
  const cutoff = now - ORPHAN_GRACE_MS;
  const orphans: OrphanFile[] = [];
  for (const kind of KINDS) {
    for (const f of await storage.list(`${FOLDER}/`, kind)) {
      if (f.createdAt.getTime() > cutoff) continue;
      if (!(await isFileUsed(f.publicId))) orphans.push({ publicId: f.publicId, kind });
    }
  }
  return orphans;
};

/** Faylları silir; birinin alınmaması qalanlarını dayandırmır */
export const deleteFiles = async (files: OrphanFile[]): Promise<{ deleted: number; failed: number }> => {
  let failed = 0;
  for (const f of files) {
    await storage.destroy(f.publicId, f.kind).catch((err) => {
      failed++;
      console.error('[cleanup] silinmədi:', f.publicId, err);
    });
  }
  return { deleted: files.length - failed, failed };
};
