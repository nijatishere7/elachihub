import { useEffect, useRef, useState } from 'react';
import api, { getErrorMessage } from '../services/api';
import { ChevronDown, Plus, RotateCw, Search, X } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { useCurrentUser } from '../context/AuthContext';
import { useFeedback } from '../context/FeedbackContext';
import { PATHS } from '../routes/paths';
import type { TaskItem, TaskType } from '../types';
import { inputClass, linkClass, panelClass, smallSecondaryButtonClass } from '../components/ui';
import { StatsCards } from '../features/tasks/StatsCards';
import { TaskCard } from '../features/tasks/TaskCard';
import { TaskCreateForm, type TaskDraft } from '../features/tasks/TaskCreateForm';
import {
  BUCKET_LABEL,
  BUCKET_ORDER,
  SECTION_LABEL,
  TYPE_FILTERS,
  bucketOf,
  isDueSoon,
  oldestSubmission,
  type Bucket,
  type FocusSection,
} from '../features/tasks/taskMeta';
import { useNow, useTaskData } from '../features/tasks/useTaskData';

const isTaskType = (v: string | null): v is TaskType => v === 'group' || v === 'private' || v === 'personal';
const isFocusSection = (v: string | null): v is FocusSection => v === 'review' || v === 'overdue' || v === 'soon';
/** Axtarış üçün: böyük/kiçik hərf və Azərbaycan hərfləri fərq etmir ("sekil" → "Şəkil") */
const fold = (s: string) =>
  s.toLocaleLowerCase('az').normalize('NFD').replace(/\p{M}/gu, '').replace(/ə/g, 'e').replace(/ı/g, 'i');

export function TasksPage() {
  const user = useCurrentUser();
  const { tasks, menteesProgress, archivedCount, loading, failed, retry, reload } = useTaskData(user.role);
  const now = useNow();

  // Seçilmiş filtr URL-də saxlanılır (?nov=group), səhifə yenilənəndə və ya link paylaşılanda itmir
  const [params, setParams] = useSearchParams();
  const rawFilter = params.get('nov');
  const filter: 'all' | TaskType = isTaskType(rawFilter) ? rawFilter : 'all';
  // Qrupum səhifəsindən keçid: ?menti=<id> — yalnız həmin mentinin tapşırıqları
  const menteeId = params.get('menti');
  const mentee = menteeId ? menteesProgress.find((m) => m.menteeId === menteeId) : undefined;
  const byMentee = menteeId ? tasks.filter((t) => t.assignees?.some((a) => a.mentee._id === menteeId)) : tasks;
  const byType = filter === 'all' ? byMentee : byMentee.filter((t) => t.type === filter);
  // ?axtar=<mətn>: başlığa görə axtarış, arxivi də əhatə edir
  const query = params.get('axtar') ?? '';
  const needle = fold(query.trim());
  const matches = (t: TaskItem) => !needle || fold(t.title).includes(needle);
  const visible = byType.filter(matches);
  const setQuery = (value: string) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value) next.set('axtar', value);
        else next.delete('axtar');
        return next;
      },
      { replace: true }
    );
  const rawSection = params.get('bolme');
  const section = isFocusSection(rawSection) ? rawSection : null;
  const setSection = (value: FocusSection | null) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value) next.set('bolme', value);
        else next.delete('bolme');
        return next;
      },
      { replace: true }
    );

  // Siyahı son tarixə görə sıralanıb gəlir; qruplara bölürük, yoxlama növbəsində ən köhnə təhvil birinci
  const inSection = (t: TaskItem) => !section || (section === 'soon' ? isDueSoon(t, user, now) : bucketOf(t, user, now) === section);
  const groups = BUCKET_ORDER[user.role]
    .map((bucket) => {
      const items = visible.filter((t) => bucketOf(t, user, now) === bucket && inSection(t));
      if (bucket === 'review' && user.role === 'mentor') items.sort((a, b) => oldestSubmission(a) - oldestSubmission(b));
      return { bucket, items };
    })
    .filter((g) => g.items.length > 0);

  // Bölmələr açılıb-bağlanır; seçim bu cihazda yadda qalır. Tamamlananlar əvvəlcədən bağlıdır
  const sectionsKey = `elachihub_sections_${user.id}`;
  const [openState, setOpenState] = useState<Partial<Record<Bucket, boolean>>>(() => {
    try {
      return JSON.parse(localStorage.getItem(sectionsKey) ?? '{}');
    } catch {
      return {};
    }
  });
  const saveOpen = (bucket: Bucket, open: boolean) => {
    if ((openState[bucket] ?? bucket !== 'done') === open) return;
    const next = { ...openState, [bucket]: open };
    setOpenState(next);
    localStorage.setItem(sectionsKey, JSON.stringify(next));
  };

  const { error } = useFeedback();

  // Arxiv: köhnə tamamlanmış tapşırıqlar yalnız açılanda yüklənir
  const [archive, setArchive] = useState<TaskItem[] | null>(null);
  const loadArchive = () =>
    api
      .get<TaskItem[]>('/tasks', { params: { arxiv: 1 } })
      .then(({ data }) => setArchive(data))
      .catch((err) => error(getErrorMessage(err, 'Arxiv yüklənmədi')));
  const archiveVisible = (archive ?? []).filter(
    (t) => (!menteeId || t.assignees?.some((a) => a.mentee._id === menteeId)) && (filter === 'all' || t.type === filter) && matches(t)
  );
  // Görünən nəticələrin sayı: seçilmiş bölmə + (bölmə yoxdursa) arxiv
  const shownCount = groups.reduce((n, g) => n + g.items.length, 0) + (section ? 0 : archiveVisible.length);
  // Axtarış başlayanda arxiv də yüklənir ki, köhnə tapşırıqlar tapılsın
  const searchArchive = needle !== '' && archivedCount > 0 && archive === null;
  useEffect(() => {
    if (searchArchive) loadArchive();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- loadArchive hər renderdə yenidir; yalnız axtarış başlayanda işləsin
  }, [searchArchive]);

  // Tapşırığı kopyalamaq: forma doldurulur, son tarixi mentor özü seçir
  const [draft, setDraft] = useState<TaskDraft | null>(null);
  // Telefonda forma siyahının altında qalmasın deyə yuxarıda açılıb-bağlanan sətir olur (lg-dən böyükdə həmişə açıqdır)
  const [createOpen, setCreateOpen] = useState(false);
  const duplicate = (task: TaskItem) => {
    setCreateOpen(true);
    setDraft({
      key: Date.now(),
      title: task.title,
      shortNote: task.shortNote ?? '',
      type: task.type,
      assignedToId: typeof task.assignedToId === 'object' && task.assignedToId ? task.assignedToId._id : '',
      memberIds: task.memberIds ?? [],
      attachments: task.attachments ?? [],
      allowSharing: task.allowSharing !== false,
    });
    requestAnimationFrame(() => {
      const el = document.getElementById('task-title') as HTMLInputElement | null;
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el?.focus({ preventScroll: true });
    });
  };

  // Bildirişdən keçid: ?tapsiriq=<id> — siyahını yenilə, karta sürüşdür və bir neçə saniyə vurğula
  const focusId = params.get('tapsiriq');
  const [readyId, setReadyId] = useState<string | null>(null);
  const handledRef = useRef<string | null>(null);

  useEffect(() => {
    if (!focusId) return;
    let active = true;
    reload().then(() => {
      if (active) setReadyId(focusId);
    });
    return () => {
      active = false;
    };
  }, [focusId, reload]);

  useEffect(() => {
    if (!focusId || readyId !== focusId || handledRef.current === focusId) return;
    handledRef.current = focusId;
    const el = document.getElementById(`task-${focusId}`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    else if (!tasks.some((t) => t._id === focusId)) error('Tapşırıq siyahıda yoxdur: silinib və ya arxivdədir');
  }, [focusId, readyId, tasks, error]);

  useEffect(() => {
    if (!focusId) return;
    const timer = setTimeout(() => {
      handledRef.current = null;
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.delete('tapsiriq');
          return next;
        },
        { replace: true }
      );
    }, 5000);
    return () => clearTimeout(timer);
  }, [focusId, setParams]);

  const countOf = (value: 'all' | TaskType) =>
    value === 'all' ? byMentee.length : byMentee.filter((t) => t.type === value).length;

  const clearMentee = () =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete('menti');
        return next;
      },
      { replace: true }
    );

  // Kartdakı əməliyyatdan sonra: aktiv siyahı və (açılıbsa) arxiv də yenilənir ki, silinən/dəyişən kart köhnə qalmasın
  const refreshAll = async () => {
    await reload();
    if (archive !== null) await loadArchive();
  };

  const renderCard = (task: TaskItem) => (
    <TaskCard key={task._id} task={task} user={user} now={now} onChanged={refreshAll} highlighted={task._id === focusId}
      mentees={menteesProgress} onlyMenteeId={menteeId} onDuplicate={duplicate} />
  );

  return (
    <>
      <h1 className="sr-only">Tapşırıqlar</h1>
      {!failed && <StatsCards tasks={tasks} user={user} now={now} archivedCount={archivedCount} section={section} onSection={setSection} />}

      {user.role === 'mentor' && !loading && !failed && menteesProgress.length === 0 && (
        <p className="p-3 rounded-lg border border-accent/40 bg-accent-soft text-sm text-accent-ink">
          Hələ təsdiqlənmiş mentiniz yoxdur. Qrup kodunuzu <Link to={PATHS.group} className={linkClass}>Qrupum</Link> səhifəsində tapa bilərsiniz.
        </p>
      )}

      <button type="button" aria-expanded={createOpen} aria-controls="task-create"
        onClick={() => setCreateOpen((o) => !o)}
        className={`lg:hidden w-full flex items-center gap-2 px-4 py-3 text-left text-sm font-semibold cursor-pointer hover:bg-surface-2 ${panelClass}`}>
        <Plus className={`w-4 h-4 text-primary-ink transition-transform ${createOpen ? 'rotate-45' : ''}`} aria-hidden />
        {user.role === 'mentor' ? 'Yeni tapşırıq' : 'Şəxsi tapşırıq əlavə edin'}
        <ChevronDown className={`ml-auto w-4 h-4 text-muted transition-transform ${createOpen ? 'rotate-180' : ''}`} aria-hidden />
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <section className="order-1 lg:order-2 lg:col-span-2 space-y-4" aria-labelledby="task-list-title">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="task-list-title" className="text-lg font-semibold">Tapşırıqlar</h2>
            {/* Telefonda dörd bərabər sütun: axtarış sahəsi ilə eyni endədir və 320px-də də sınmır */}
            <div className="grid grid-cols-4 w-full sm:w-auto sm:flex gap-1 p-1 rounded-lg bg-surface-2 border border-line" role="group" aria-label="Növə görə süzgəc">
              {TYPE_FILTERS.map(({ value, label }) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={filter === value}
                  onClick={() =>
                    setParams(
                      (prev) => {
                        const next = new URLSearchParams(prev);
                        if (value === 'all') next.delete('nov');
                        else next.set('nov', value);
                        return next;
                      },
                      { replace: true }
                    )
                  }
                  className={`min-w-0 px-1 sm:px-3 py-1.5 pointer-coarse:py-2.5 rounded-md text-sm font-medium whitespace-nowrap transition-colors ${
                    filter === value ? 'bg-raised text-primary-ink shadow-[0_1px_3px_rgb(0_0_0/0.12)]' : 'text-muted hover:text-ink'
                  }`}
                >
                  {label} <span className="nums font-normal">{countOf(value)}</span>
                </button>
              ))}
            </div>
          </div>

          {(tasks.length > 0 || archivedCount > 0) && (
            <div>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" aria-hidden />
                <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} maxLength={100}
                  placeholder="Başlığa görə axtar" aria-label="Tapşırıqları başlığa görə axtar" className={`${inputClass} pl-9`} />
              </div>
              {needle && (
                <p role="status" className="mt-1.5 text-sm text-muted">
                  <span className="nums">{shownCount}</span> tapşırıq tapıldı
                  {archive === null && archivedCount > 0 && ' (arxiv yüklənir...)'}
                </p>
              )}
            </div>
          )}

          {menteeId && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-primary-soft px-3.5 py-2.5 text-sm">
              <span>
                <span className="text-muted">Menti üzrə: </span>
                <b className="text-primary-ink">{mentee?.fullName ?? 'Menti tapılmadı'}</b>
              </span>
              <button type="button" onClick={clearMentee} className={smallSecondaryButtonClass}>
                <X className="w-3.5 h-3.5" aria-hidden /> Hamısını göstər
              </button>
            </div>
          )}

          {section && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-primary-soft px-3.5 py-2.5 text-sm">
              <span>
                <span className="text-muted">Yalnız: </span>
                <b className="text-primary-ink">{SECTION_LABEL[section]}</b>
              </span>
              <button type="button" onClick={() => setSection(null)} className={smallSecondaryButtonClass}>
                <X className="w-3.5 h-3.5" aria-hidden /> Hamısını göstər
              </button>
            </div>
          )}

          {loading ? (
            <div className="space-y-3" aria-busy="true">
              {[0, 1, 2].map((i) => (
                <div key={i} className={`h-28 animate-pulse ${panelClass}`} />
              ))}
            </div>
          ) : failed ? (
            <div role="alert" className={`p-8 text-center text-sm ${panelClass}`}>
              <p className="font-semibold text-ink">Tapşırıqlar yüklənmədi</p>
              <p className="mt-1 text-muted">Server cavab vermədi. Bir az gözləyib yenidən cəhd edin: server yatmışdısa, oyanması 1 dəqiqəyə qədər çəkə bilər.</p>
              <button type="button" onClick={retry} className={`mt-4 ${smallSecondaryButtonClass}`}>
                <RotateCw className="w-3.5 h-3.5" aria-hidden /> Yenidən cəhd et
              </button>
            </div>
          ) : groups.length === 0 ? (
            <div className={`p-8 text-center text-sm text-muted ${panelClass}`}>
              {needle
                ? archiveVisible.length > 0 && !section
                  ? 'Aktiv tapşırıqlarda uyğun nəticə yoxdur. Arxivdəki nəticələr aşağıdadır.'
                  : 'Axtarışa uyğun tapşırıq yoxdur.'
                : section && visible.length > 0
                ? section === 'review'
                  ? 'Yoxlama gözləyən iş yoxdur.'
                  : section === 'soon'
                  ? 'Son tarixi yaxınlaşan tapşırıq yoxdur.'
                  : 'Gecikən tapşırıq yoxdur.'
                : filter === 'all'
                ? user.role === 'mentor'
                  ? 'Hələ tapşırıq yoxdur. İlk tapşırığı "Yeni tapşırıq" formundan yaradın.'
                  : 'Hələ tapşırıq yoxdur. Mentorunuz tapşırıq verdikdə burada görünəcək.'
                : 'Bu növdə tapşırıq yoxdur.'}
            </div>
          ) : (
            <div className="space-y-6">
              {groups.map(({ bucket, items }) => {
                // Axtarışda, tək bölmə görünüşündə və bildirişdən keçiddə bölmə həmişə açıqdır ki, kart görünsün
                const forced = needle !== '' || section !== null || items.some((t) => t._id === focusId);
                return (
                  <details key={bucket} className="group" open={forced || (openState[bucket] ?? bucket !== 'done')}
                    onToggle={(e) => !forced && saveOpen(bucket, e.currentTarget.open)}>
                    <summary
                      className={`-mx-2 flex w-fit cursor-pointer list-none items-center gap-1.5 rounded-md px-2 py-1 pointer-coarse:py-2.5 text-sm font-semibold hover:bg-surface-2 transition-colors [&::-webkit-details-marker]:hidden ${
                        bucket === 'overdue' ? 'text-danger-ink' : bucket === 'review' ? 'text-accent-ink' : 'text-muted hover:text-ink'
                      }`}>
                      <ChevronDown className="w-4 h-4 transition-transform -rotate-90 group-open:rotate-0" aria-hidden />
                      {BUCKET_LABEL[bucket]} <span className="nums font-normal">({items.length})</span>
                    </summary>
                    <div className="mt-3 space-y-3">{items.map(renderCard)}</div>
                  </details>
                );
              })}
            </div>
          )}

          {!loading && !section && archivedCount > 0 && (
            <details className="group" open={needle !== '' && archive !== null ? true : undefined}
              onToggle={(e) => (e.currentTarget as HTMLDetailsElement).open && archive === null && loadArchive()}>
              <summary className="-mx-2 flex w-fit cursor-pointer list-none flex-wrap items-center gap-1.5 rounded-md px-2 py-1 pointer-coarse:py-2.5 text-sm font-semibold text-muted hover:text-ink hover:bg-surface-2 transition-colors [&::-webkit-details-marker]:hidden">
                <ChevronDown className="w-4 h-4 transition-transform -rotate-90 group-open:rotate-0" aria-hidden />
                Arxiv <span className="nums font-normal">({archivedCount})</span>
                <span className="font-normal">· 14 gündən köhnə tamamlanmışlar</span>
              </summary>
              <div className="mt-3 space-y-3" aria-busy={archive === null}>
                {archive === null ? (
                  <div className={`h-20 animate-pulse ${panelClass}`} />
                ) : archiveVisible.length === 0 ? (
                  <p className="text-sm text-muted">Bu filtrə uyğun arxiv tapşırığı yoxdur.</p>
                ) : (
                  archiveVisible.map(renderCard)
                )}
              </div>
            </details>
          )}
        </section>

        <div id="task-create" className={`${createOpen ? 'order-0' : 'hidden'} lg:block lg:order-1 lg:sticky lg:top-20`}>
          <TaskCreateForm key={draft?.key} draft={draft} user={user} mentees={menteesProgress}
            onCreated={() => {
              setDraft(null);
              setCreateOpen(false);
              reload();
            }} />
        </div>
      </div>
    </>
  );
}
