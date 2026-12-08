import { gzipSync, gunzipSync } from 'node:zlib';
import mongoose from 'mongoose';

const { EJSON } = mongoose.mongo.BSON;

interface BackupFile {
  meta: { app: 'elachihub'; createdAt: string; counts: Record<string, number> };
  collections: Record<string, unknown[]>;
}

const db = () => {
  const d = mongoose.connection.db;
  if (!d) throw new Error('Bazaya qoşulma yoxdur');
  return d;
};

// shortcut: hər şey yaddaşda saxlanılır — kiçik baza üçün kifayətdir, onlarla MB-a çatsa mongodump-a keçin
/** Bütün kolleksiyaları gzip-lənmiş canonical EJSON kimi qaytarır (ObjectId, Date tipləri qorunur) */
export const exportDatabase = async (): Promise<{ data: Buffer; counts: Record<string, number> }> => {
  const collections: Record<string, unknown[]> = {};
  const counts: Record<string, number> = {};
  const infos = await db().listCollections({}, { nameOnly: true }).toArray();
  for (const { name } of infos) {
    if (name.startsWith('system.')) continue;
    collections[name] = await db().collection(name).find().toArray();
    counts[name] = collections[name].length;
  }
  const file: BackupFile = {
    meta: { app: 'elachihub', createdAt: new Date().toISOString(), counts },
    collections,
  };
  return { data: gzipSync(EJSON.stringify(file, { relaxed: false })), counts };
};

/** Faylı oxuyur və yoxlayır, bazaya toxunmur */
export const readBackup = (data: Buffer): BackupFile => {
  let file: BackupFile;
  try {
    file = EJSON.parse(gunzipSync(data).toString('utf8'), { relaxed: false }) as BackupFile;
  } catch {
    throw new Error('Fayl oxunmadı: ElachiHub ehtiyat nüsxəsi deyil və ya zədələnib');
  }
  if (file?.meta?.app !== 'elachihub' || typeof file.collections !== 'object') {
    throw new Error('Fayl ElachiHub ehtiyat nüsxəsi deyil');
  }
  // canonical parse sayları Int32 obyekti kimi qaytarır
  for (const k of Object.keys(file.meta.counts)) file.meta.counts[k] = Number(file.meta.counts[k]);
  return file;
};

/** Fayldakı kolleksiyaların məzmununu tam əvəz edir. Faylda olmayan kolleksiyalara toxunmur. */
export const importDatabase = async (data: Buffer): Promise<Record<string, number>> => {
  const file = readBackup(data);
  const counts: Record<string, number> = {};
  for (const [name, docs] of Object.entries(file.collections)) {
    const col = db().collection(name);
    await col.deleteMany({});
    if (docs.length > 0) await col.insertMany(docs as mongoose.mongo.OptionalId<mongoose.mongo.Document>[]);
    counts[name] = docs.length;
  }
  return counts;
};
