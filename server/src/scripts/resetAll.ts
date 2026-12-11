import mongoose from 'mongoose';
import { env } from '../config/env';
import { storage, type FileKind } from '../services/storage';
import { deleteFiles } from '../services/cleanup';
import { FOLDER } from '../services/attachments';
import { runCli } from './_cli';

const USAGE = 'npm run reset-all [-- --confirm <baza-adı>]';
const KINDS: FileKind[] = ['image', 'video', 'raw'];

/** Şifrəsiz ünvan: yalnız host və baza adı göstərilir */
const target = (dbName: string): string => {
  try {
    const u = new URL(env.mongoUri);
    return `${u.protocol}//${u.host}/${dbName}`;
  } catch {
    return `(ünvan oxunmadı)/${dbName}`;
  }
};

// Hər şeyi sıfırlayır: bazadakı bütün kolleksiyaların sənədləri və Cloudinary-dəki elachihub/ qovluğunun faylları.
// --confirm olmadan yalnız nəyin silinəcəyini göstərir. Silmək üçün baza adını əl ilə yazmaq lazımdır.
runCli(USAGE, { confirm: { type: 'string' } }, async (values) => {
  const db = mongoose.connection.db;
  if (!db) throw new Error('Baza bağlantısı yoxdur');

  const collections = (await db.listCollections({}, { nameOnly: true }).toArray())
    .map((c) => c.name)
    .filter((name) => !name.startsWith('system.'))
    .sort();
  const counts = await Promise.all(collections.map(async (name) => [name, await db.collection(name).countDocuments()] as const));

  console.log(`\nBaza: ${target(db.databaseName)}`);
  console.log(`Mühit: NODE_ENV=${env.nodeEnv}`);
  console.log('\nSilinəcək sənədlər:');
  for (const [name, n] of counts) console.log(`  ${name}: ${n}`);
  console.log(`  cəmi: ${counts.reduce((a, [, n]) => a + n, 0)}`);

  const files = storage.enabled
    ? (await Promise.all(KINDS.map(async (kind) => (await storage.list(`${FOLDER}/`, kind)).map((f) => ({ publicId: f.publicId, kind })))))
        .flat()
    : [];
  console.log(
    storage.enabled
      ? `\nCloudinary (${FOLDER}/ qovluğu): ${files.length} fayl` +
          KINDS.map((k) => ` · ${k}: ${files.filter((f) => f.kind === k).length}`).join('')
      : '\nCloudinary ayarları yoxdur: fayllara toxunulmayacaq'
  );

  if (values.confirm === undefined) {
    console.log('\nHeç nə silinmədi. Bu əməliyyat geri qaytarılmır: əvvəlcə "npm run backup" ilə nüsxə götürün.');
    console.log(`Silmək üçün: npm run reset-all -- --confirm ${db.databaseName}\n`);
    return;
  }
  // Səhv bazanı (məs. .env-də production qalıb) silməmək üçün ad əl ilə təkrarlanmalıdır
  if (values.confirm !== db.databaseName) {
    throw new Error(`--confirm "${values.confirm}" qoşulduğunuz bazanın adı ilə ("${db.databaseName}") eyni deyil. Heç nə silinmədi`);
  }

  // Əvvəl fayllar: yarıda kəsilsə, baza hələ yerindədir və skript təkrar işlədilə bilər
  if (files.length > 0) {
    const { deleted, failed } = await deleteFiles(files);
    console.log(`\nCloudinary: silindi ${deleted}, alınmadı ${failed}`);
    if (failed > 0) throw new Error('Bəzi fayllar silinmədi, baza toxunulmaz qaldı. Skripti yenidən işlədin');
  }

  // deleteMany (drop yox): indekslər yerində qalır
  for (const name of collections) await db.collection(name).deleteMany({});
  console.log(`Baza: ${collections.length} kolleksiya boşaldıldı (indekslər saxlanıldı).`);
  console.log('\nNövbəti addım: ilk mentor üçün dəvət kodu yaradın: npm run mentor-invite -- --name "Ad Soyad"\n');
});
