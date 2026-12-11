import { DocLayout, DocSection, docListClass } from '../components/DocLayout';

const UPDATED = '12 dekabr 2026';

export function PrivacyPage() {
  return (
    <DocLayout title="Məxfilik bildirişi" subtitle={`Son yenilənmə: ${UPDATED}`}>
      <p>
        ƏlaçıHub Əlaçı təqaüd proqramında mentor və mentilərin birgə işini təşkil edir. Məlumatlarınız yalnız bunun
        üçün istifadə olunur: satılmır, reklam üçün işlənmir, başqa məqsədlə ötürülmür.
      </p>

      <DocSection title="Hansı məlumatları saxlayırıq">
        <ul className={docListClass}>
          <li><b>Hesab:</b> ad və soyad, e-poçt, rol (mentor və ya menti), hansı mentorun qrupunda olduğunuz. Şifrə açıq şəkildə saxlanılmır, yalnız geri çevrilməz heşi saxlanılır.</li>
          <li><b>İş:</b> tapşırıqlar və son tarixlər, təhvil qeydləri, mentor rəyləri, şərhlər və yüklədiyiniz fayllar.</li>
          <li><b>Paylaşma seçimi:</b> təhvilinizi qrupla paylaşıb-paylaşmadığınız və mentorun onu nümunə seçib-seçmədiyi.</li>
          <li><b>Şərhlərə baxış vaxtı:</b> hər tapşırıq üzrə şərhləri sonuncu dəfə nə vaxt açdığınız. Yalnız yeni şərh sayını göstərmək üçün istifadə olunur.</li>
          <li><b>Bildirişlər:</b> platformadakı bildirişlər 60 gündən sonra avtomatik silinir.</li>
          <li><b>Push bildirişləri:</b> yalnız icazə versəniz, brauzerinizin bildiriş ünvanı saxlanılır.</li>
        </ul>
      </DocSection>

      <DocSection title="Cihazınızda nə qalır">
        <p>
          Giriş tokeni, yarımçıq təhvil qeydləri, mentorların hazır rəy şablonları və tapşırıq bölmələrinin açıq/bağlı vəziyyəti
          brauzerin yaddaşında (localStorage), tətbiq faylları isə
          internetsiz açılmaq üçün keşdə saxlanılır. Reklam və izləmə kukiləri, analitika xidmətləri istifadə olunmur. Tətbiqdə gözlənilməz texniki xəta baş verəndə yalnız xətanın mətni və səhifənin ünvanı server loguna yazılır.
        </p>
      </DocSection>

      <DocSection title="Məlumatlarınızı kim görür">
        <ul className={docListClass}>
          <li>Mentorunuz: onun verdiyi tapşırıqlar üzrə təhvillərinizi, şərhlərinizi və fayllarınızı. Şəxsi tapşırıqlarınızı yalnız siz görürsünüz.</li>
          <li>Digər mentilər sizin təhvillərinizi, şərhlərinizi və fayllarınızı görmür. Yeganə istisna: qrup tapşırığında təhvilinizi özünüz qrupla paylaşmısınızsa (aşağıya baxın).</li>
          <li>Proqram koordinatoru: hər mentinin adını, e-poçtunu və irəliləyiş göstəricilərini (tapşırıq sayı, təsdiqlənən, gecikən, yoxlama gözləyən). Təhvil mətnlərini, şərhləri və faylları bu hesabat göstərmir.</li>
          <li>Platformanı idarə edən texniki şəxs: digər məlumatlara yalnız dəstək, hesab köçürmə və ya silmə tələbi zamanı baxır.</li>
        </ul>
      </DocSection>

      <DocSection title="Qrupla paylaşılan təhvillər">
        <ul className={docListClass}>
          <li>Paylaşma yalnız qrup tapşırığında və yalnız sizin seçiminizlədir: susmaya görə bağlıdır. Mentor tapşırıqda paylaşmanı söndürə bilər, amma sizin əvəzinizə aça bilməz.</li>
          <li><b>Kim görür:</b> yalnız həmin tapşırığa aid olan, mentorunuzun təsdiqlədiyi qrup yoldaşlarınız və yalnız mentor işinizi təsdiqləyəndən sonra. İşini hələ təhvil verməyən yoldaşlar yalnız mentorun "Nümunə iş" seçdiyi işləri görür.</li>
          <li><b>Nə görünür:</b> adınız və soyadınız, təhvil tarixi, son təhvil qeydiniz və fayllarınız. E-poçtunuz, mentorun rəyi, şərhlər, təhvil tarixçəsi və gecikmə qeydi heç vaxt göstərilmir.</li>
          <li><b>Dayandırmaq:</b> paylaşmanı istənilən vaxt tapşırığın kartından söndürə bilərsiniz, iş dərhal gizlənir. Yoldaşlarınızın artıq endirdiyi faylları geri qaytarmaq mümkün deyil. Paylaşılan faylların linki 15 dəqiqə işləyir.</li>
          <li>Qrupdan çıxsanız, başqa mentora keçsəniz və ya hesabınız bağlansa, paylaşdığınız işlər yoldaşlarınıza artıq görünmür.</li>
        </ul>
      </DocSection>

      <DocSection title="Xidmət təminatçıları">
        <p>
          Platforma bu xidmətlər üzərində işləyir: MongoDB Atlas (verilənlər bazası), Render (server), Vercel (veb
          sayt), Cloudinary (fayllar). Push bildirişləri brauzerinizin bildiriş xidməti (Google, Apple, Mozilla və ya
          Microsoft) vasitəsilə çatdırılır. Bu serverlər Azərbaycandan kənarda yerləşə bilər.
        </p>
      </DocSection>

      <DocSection title="Nə qədər saxlanılır">
        <p>
          Məlumatlar hesabınız mövcud olduğu müddətdə saxlanılır. Hesab silindikdə profiliniz, tapşırıqlarınız,
          təhvilləriniz, bildirişləriniz və fayllarınız silinir. Ehtiyat nüsxələrində bir müddət qala bilər.
        </p>
      </DocSection>

      <DocSection title="Hüquqlarınız">
        <ul className={docListClass}>
          <li>Saxlanılan məlumatlarınızı görmək, düzəltmək və ya hesabınızın silinməsini istəmək üçün proqram koordinatoruna müraciət edin.</li>
          <li>Push bildirişlərini istənilən vaxt Profil səhifəsindən söndürə bilərsiniz.</li>
        </ul>
      </DocSection>

      <DocSection title="Təhlükəsizlik">
        <p>
          Bütün bağlantılar HTTPS ilə şifrələnir. Fayllar yalnız onlara icazəsi olan istifadəçilərə qısa müddətli
          linklə açılır. Şifrə bərpası yalnız mentorun verdiyi birdəfəlik kodla mümkündür.
        </p>
      </DocSection>
    </DocLayout>
  );
}
