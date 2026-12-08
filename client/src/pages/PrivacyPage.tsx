import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { PATHS } from '../routes/paths';
import { Wordmark } from '../components/Wordmark';
import { linkClass, panelClass } from '../components/ui';

const UPDATED = '8 dekabr 2026';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2.5">
      <h2 className="text-base font-semibold text-ink">{title}</h2>
      {children}
    </section>
  );
}

const list = 'list-disc pl-5 space-y-1.5 marker:text-muted';

/** Hamıya açıq: giriş etmiş və etməmiş istifadəçi eyni mətni görür */
export function PrivacyPage() {
  const { user } = useAuth();

  return (
    <div className="min-h-dvh bg-ground text-ink flex flex-col items-center gap-6 px-4 py-10 safe-x">
      <Link to={user ? PATHS.home : PATHS.login} aria-label="ƏlaçıHub ana səhifə">
        <Wordmark className="text-2xl" />
      </Link>
      <main className={`w-full max-w-2xl p-6 sm:p-8 ${panelClass}`}>
        <h1 className="text-2xl font-bold tracking-[-0.02em]">Məxfilik bildirişi</h1>
        <p className="text-sm text-muted mt-1.5">Son yenilənmə: {UPDATED}</p>

        <div className="mt-6 space-y-7 text-sm leading-relaxed text-ink [&_p]:max-w-[65ch]">
          <p>
            ƏlaçıHub Əlaçı təqaüd proqramında mentor və mentilərin birgə işini təşkil edir. Məlumatlarınız yalnız bunun
            üçün istifadə olunur: satılmır, reklam üçün işlənmir, başqa məqsədlə ötürülmür.
          </p>

          <Section title="Hansı məlumatları saxlayırıq">
            <ul className={list}>
              <li><b>Hesab:</b> ad və soyad, e-poçt, rol (mentor və ya menti), hansı mentorun qrupunda olduğunuz. Şifrə açıq şəkildə saxlanılmır, yalnız geri çevrilməz heşi saxlanılır.</li>
              <li><b>İş:</b> tapşırıqlar və son tarixlər, təhvil qeydləri, mentor rəyləri, şərhlər və yüklədiyiniz fayllar.</li>
              <li><b>Bildirişlər:</b> platformadakı bildirişlər 60 gündən sonra avtomatik silinir.</li>
              <li><b>Push bildirişləri:</b> yalnız icazə versəniz, brauzerinizin bildiriş ünvanı saxlanılır.</li>
            </ul>
          </Section>

          <Section title="Cihazınızda nə qalır">
            <p>
              Giriş tokeni, yarımçıq təhvil qeydləri və mentorların hazır rəy şablonları brauzerin yaddaşında (localStorage), tətbiq faylları isə
              internetsiz açılmaq üçün keşdə saxlanılır. Reklam və izləmə kukiləri, analitika xidmətləri istifadə olunmur.
            </p>
          </Section>

          <Section title="Məlumatlarınızı kim görür">
            <ul className={list}>
              <li>Mentorunuz: tapşırıqlarınızı, təhvillərinizi, şərhlərinizi və fayllarınızı.</li>
              <li>Digər mentilər sizin təhvillərinizi, şərhlərinizi və fayllarınızı görmür.</li>
              <li>Platformanı idarə edən texniki şəxs: yalnız dəstək, hesab köçürmə və ya silmə tələbi zamanı.</li>
            </ul>
          </Section>

          <Section title="Xidmət təminatçıları">
            <p>
              Platforma bu xidmətlər üzərində işləyir: MongoDB Atlas (verilənlər bazası), Render (server), Vercel (veb
              sayt), Cloudinary (fayllar). Push bildirişləri brauzerinizin bildiriş xidməti (Google, Apple, Mozilla və ya
              Microsoft) vasitəsilə çatdırılır. Bu serverlər Azərbaycandan kənarda yerləşə bilər.
            </p>
          </Section>

          <Section title="Nə qədər saxlanılır">
            <p>
              Məlumatlar hesabınız mövcud olduğu müddətdə saxlanılır. Hesab silindikdə profiliniz, tapşırıqlarınız,
              təhvilləriniz, bildirişləriniz və fayllarınız silinir. Ehtiyat nüsxələrində bir müddət qala bilər.
            </p>
          </Section>

          <Section title="Hüquqlarınız">
            <ul className={list}>
              <li>Saxlanılan məlumatlarınızı görmək, düzəltmək və ya hesabınızın silinməsini istəmək üçün proqram koordinatoruna müraciət edin.</li>
              <li>Push bildirişlərini istənilən vaxt Profil səhifəsindən söndürə bilərsiniz.</li>
            </ul>
          </Section>

          <Section title="Təhlükəsizlik">
            <p>
              Bütün bağlantılar HTTPS ilə şifrələnir. Fayllar yalnız onlara icazəsi olan istifadəçilərə qısa müddətli
              linklə açılır. Şifrə bərpası yalnız mentorun verdiyi birdəfəlik kodla mümkündür.
            </p>
          </Section>
        </div>

        <p className="mt-8 pt-5 border-t border-line text-sm text-muted">
          <Link to={user ? PATHS.home : PATHS.login} className={linkClass}>
            {user ? 'Tapşırıqlara qayıt' : 'Girişə qayıt'}
          </Link>
        </p>
      </main>
    </div>
  );
}
