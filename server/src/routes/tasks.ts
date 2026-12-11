import { Router } from 'express';
import { z } from 'zod';
import { Types } from 'mongoose';
import Task, { TASK_TYPES, groupIncludes, groupMemberFilter, type TaskDoc } from '../models/Task';
import TaskProgress, { COMMENT_LIMIT, HISTORY_LIMIT, type HistoryAction, type ITaskProgress } from '../models/TaskProgress';
import Notification from '../models/Notification';
import User, { approvedMentorId, findApprovedMentees, type UserDoc } from '../models/User';
import { protect, requirePasswordChanged, currentUser, type AuthRequest } from '../middleware/auth';
import { HttpError, objectId, parse } from '../utils/http';
import { ensureProgressRows, menteesProgress, serializeProgress } from '../services/progress';
import { notify, quote } from '../services/notifications';
import { attachmentListSchema, releaseFiles, removedFrom, resolveAttachments, serializeAttachments } from '../services/attachments';
import type { IAttachment } from '../models/Attachment';

const router = Router();

router.use(protect, requirePasswordChanged);

// ---------- Sxemlər ----------

// Deadline saat qurşağı ilə göndərilməlidir (məs. 2026-12-05T10:00:00.000Z),
// əks halda server onu öz saat qurşağına görə oxuyar və vaxt sürüşər.
const deadlineSchema = z
  .string({ message: 'Son tarixi daxil edin' })
  .refine((s) => /(Z|[+-]\d{2}:\d{2})$/i.test(s) && !Number.isNaN(Date.parse(s)), {
    message: 'Son tarixin formatı yanlışdır',
  })
  .transform((s) => new Date(s));

const titleSchema = z
  .string({ message: 'Başlıq daxil edin' })
  .trim()
  .min(1, { message: 'Başlıq boş ola bilməz' })
  .max(200, { message: 'Başlıq ən çox 200 simvol ola bilər' });

const noteSchema = z
  .string({ message: 'Qeyd mətn olmalıdır' })
  .trim()
  .max(2000, { message: 'Qeyd ən çox 2000 simvol ola bilər' });

const createSchema = z.object({
  title: titleSchema,
  shortNote: noteSchema.optional().default(''),
  type: z.enum(TASK_TYPES, { message: 'Yanlış tapşırıq növü' }),
  deadline: deadlineSchema,
  assignedToId: objectId.optional(),
  // Qrup tapşırığı yalnız bu mentilərə (boş və ya yoxdursa bütün qrupa)
  memberIds: z.array(objectId).max(200).optional(),
  // Həftəlik seriya: ümumi say (2-12), birincisi göstərilən son tarixdə
  repeatWeeks: z.number().int().min(2, { message: 'Seriya ən azı 2 həftə olmalıdır' }).max(12, { message: 'Seriya ən çox 12 həftə ola bilər' }).optional(),
  // Əvvəlcədən Cloudinary-yə yüklənmiş fayllar (bax: /api/uploads/sign)
  attachments: attachmentListSchema.optional(),
  // Qrup tapşırığı: mentilər təhvillərini qrupla paylaşa bilərmi (susmaya görə bəli)
  allowSharing: z.boolean().optional(),
});

const updateSchema = z.object({
  title: titleSchema.optional(),
  shortNote: noteSchema.optional(),
  deadline: deadlineSchema.optional(),
  assignedToId: objectId.optional(),
  // Verilərsə, tam siyahıdır: olmayanlar tapşırıqdan çıxarılır
  attachments: attachmentListSchema.optional(),
  allowSharing: z.boolean().optional(),
});

const statusSchema = z.object({
  status: z.enum(['todo', 'in_progress', 'done'], { message: 'Status yanlışdır' }),
});

const SUBMIT_EMPTY = 'Təhvil qeydi yazın və ya fayl əlavə edin: gördüyünüz iş haqqında qısa izah, link və ya fayl';

const submitSchema = z.object({
  submissionNote: noteSchema.optional().default(''),
  // Verilərsə, təhvilin tam fayl siyahısıdır; verilməzsə əvvəlki fayllar qalır
  attachments: attachmentListSchema.optional(),
  // Verilməzsə, əvvəlki seçim qalır
  shareWithGroup: z.boolean().optional(),
});

const shareSchema = z.object({ share: z.boolean({ message: 'Paylaşma seçimi yanlışdır' }) });

const featureSchema = z.object({
  menteeId: objectId,
  featured: z.boolean({ message: 'Seçim yanlışdır' }),
});

const commentSchema = z.object({
  text: z.string({ message: 'Şərh yazın' }).trim().min(1, { message: 'Şərh yazın' }).max(1000, { message: 'Şərh ən çox 1000 simvol ola bilər' }),
  menteeId: objectId.optional(),
});

const seenSchema = z.object({ menteeId: objectId.optional() });

const reviewSchema = z
  .object({
    menteeId: objectId.optional(),
    decision: z.enum(['approve', 'request_changes'], { message: 'Qərar yanlışdır' }),
    feedback: noteSchema.optional().default(''),
  })
  .refine((d) => d.decision !== 'request_changes' || d.feedback.length > 0, {
    message: 'Düzəliş istəyərkən nəyin dəyişməli olduğunu yazın',
  });

// ---------- Köməkçi funksiyalar ----------

const NOT_FOUND = 'Tapşırıq tapılmadı';
const WEEK_MS = 7 * 24 * 3600_000;
const ARCHIVE_AFTER_MS = 14 * 24 * 3600_000;
const STATE_CHANGED = 'Tapşırığın vəziyyəti bu arada dəyişib. Səhifəni yeniləyib yenidən cəhd edin';

const loadTask = async (rawId: unknown): Promise<TaskDoc> => {
  const task = await Task.findById(parse(objectId, rawId));
  if (!task) throw new HttpError(404, NOT_FOUND);
  return task;
};

const sameId = (a: unknown, b: unknown): boolean => a != null && b != null && String(a) === String(b);

/** Menti bu qrup/fərdi tapşırığın icraçısıdırmı (təsdiqlənmiş mentorun tapşırığı olmalıdır) */
const isAssignedMentee = (user: UserDoc, task: TaskDoc): boolean => {
  const mentorId = approvedMentorId(user);
  if (!mentorId || !sameId(task.mentorId, mentorId)) return false;
  if (task.type === 'group') return groupIncludes(task, user._id);
  if (task.type === 'private') return sameId(task.assignedToId, user._id);
  return false;
};

const isTaskMentor = (user: UserDoc, task: TaskDoc): boolean =>
  user.role === 'mentor' && sameId(task.mentorId, user._id);

/** İstifadəçinin görə bilmədiyi tapşırıq üçün 404 (varlığı belə bilinməsin) */
const ensureVisible = (user: UserDoc, task: TaskDoc): void => {
  const visible = sameId(task.creatorId, user._id) || isTaskMentor(user, task) || isAssignedMentee(user, task);
  if (!visible) throw new HttpError(404, NOT_FOUND);
};

const SHARING_OFF = 'Bu tapşırıqda təhvilləri qrupla paylaşmaq mümkün deyil';
const GROUP_ONLY = 'Paylaşma yalnız qrup tapşırığında mümkündür';
/** Paylaşılan təhvilin fayl linkləri qısa ömürlüdür: paylaşma bağlananda tez etibarsız olsun */
const SHARED_URL_TTL_S = 15 * 60;

/** Paylaşma seçimini yazmaq üçün sahələr: bağlananda mentorun "nümunə" seçimi də gedir */
const shareFields = (share: boolean) =>
  share ? { shareWithGroup: true, sharedAt: new Date() } : { shareWithGroup: false, sharedAt: null, featuredAt: null };

const historyEntry = (action: HistoryAction, note: string, by: unknown) => ({
  $push: { history: { $each: [{ action, note, by, at: new Date() }], $slice: -HISTORY_LIMIT } },
});

/** Mentinin bu tapşırıq üzrə icra sənədi (yoxdursa yaradılır) */
const progressFor = async (taskId: Types.ObjectId, menteeId: Types.ObjectId | string) =>
  TaskProgress.findOneAndUpdate(
    { taskId, menteeId },
    { $setOnInsert: { taskId, menteeId, status: 'todo' } },
    { returnDocument: 'after', upsert: true }
  );

/** Client-ə göndərilən tapşırıq obyektindən daxili sahələri çıxarır */
const taskJson = (t: TaskDoc) => {
  const { reminderSentAt: _r, __v: _v, ...rest } = t.toObject() as unknown as Record<string, unknown>;
  return { ...rest, attachments: serializeAttachments(t.attachments) };
};

// ---------- Route-lar ----------

// 1. Yeni tapşırıq yarat
router.post('/', async (req: AuthRequest, res) => {
  const user = currentUser(req);
  const data = parse(createSchema, req.body);

  if (data.deadline.getTime() < Date.now() - 60_000) {
    throw new HttpError(400, 'Son tarix keçmiş tarix ola bilməz');
  }

  // Kimə aiddir: şəxsi (heç kim), qrup (bütün qrup və ya seçilmişlər), fərdi (bir menti)
  if (data.allowSharing !== undefined && data.type !== 'group') throw new HttpError(400, GROUP_ONLY);

  let fields: Record<string, unknown> = { type: 'personal' };
  let recipients: unknown[] = [];
  let notice = (title: string) => title;
  let pushTitle: string | undefined;

  if (data.type !== 'personal') {
    if (user.role !== 'mentor') {
      throw new HttpError(403, 'Qrup və fərdi tapşırıq yaratmaq yalnız mentorlar üçündür');
    }
    if (data.type === 'group') {
      const mentees = await findApprovedMentees(user._id);
      const memberIds = [...new Set(data.memberIds ?? [])];
      if (memberIds.some((id) => !mentees.some((m) => sameId(m._id, id)))) {
        throw new HttpError(400, 'Seçilənlərdən biri sizin təsdiqlənmiş mentiniz deyil');
      }
      // Bütün qrup seçilibsə, siyahı saxlanmır: sonradan qoşulanlar da tapşırığı alsın
      const subset = memberIds.length > 0 && memberIds.length < mentees.length ? memberIds : [];
      fields = { type: 'group', mentorId: user._id, memberIds: subset, allowSharing: data.allowSharing ?? true };
      recipients = subset.length > 0 ? subset : mentees.map((m) => m._id);
      notice = (title) => `Yeni qrup tapşırığı: ${title}`;
      pushTitle = 'Yeni qrup tapşırığı';
    } else {
      if (!data.assignedToId) {
        throw new HttpError(400, 'Fərdi tapşırıq üçün menti seçilməlidir');
      }
      const mentee = await User.exists({ _id: data.assignedToId, role: 'mentee', mentorId: user._id, mentorLinkStatus: 'approved' });
      if (!mentee) {
        throw new HttpError(400, 'Seçilən istifadəçi sizin təsdiqlənmiş mentiniz deyil');
      }
      fields = { type: 'private', mentorId: user._id, assignedToId: data.assignedToId };
      recipients = [data.assignedToId];
      notice = (title) => `Sizə fərdi tapşırıq verildi: ${title}`;
      pushTitle = 'Yeni fərdi tapşırıq';
    }
  }

  // Fayllar bir dəfə yoxlanır, seriyanın bütün surətləri eyni faylları paylaşır
  const attachments = await resolveAttachments(user._id, data.attachments ?? []);

  // Həftəlik seriya: eyni tapşırıq N dəfə, hər biri bir həftə sonra; başlığa sıra nömrəsi əlavə olunur
  const count = data.repeatWeeks ?? 1;
  const created: TaskDoc[] = [];
  for (let i = 0; i < count; i++) {
    const title = count > 1 ? `${data.title.slice(0, 190)} (${i + 1}/${count})` : data.title;
    const deadline = new Date(data.deadline.getTime() + i * WEEK_MS);
    created.push(await Task.create({ ...fields, title, shortNote: data.shortNote, creatorId: user._id, deadline, attachments }));
  }

  for (const task of created) await ensureProgressRows(task._id, recipients as string[]);
  // Seriyada bir bildiriş kifayətdir, hər həftə üçün ayrıca yox
  const first = created[0];
  const label = count > 1 ? `${quote(data.title)} (${count} həftəlik seriya)` : quote(first.title);
  await notify(recipients as string[], 'task_assigned', notice(label), first._id, { title: pushTitle, body: label });

  res.status(201).json(count > 1 ? created.map(taskJson) : taskJson(first));
});

// 2. İstifadəçinin görə biləcəyi tapşırıqlar
router.get('/', async (req: AuthRequest, res) => {
  const user = currentUser(req);
  // Arxiv: bitmiş və son tarixindən 14 gün keçmiş tapşırıqlar əsas siyahıya gəlmir, ?arxiv=1 ilə ayrıca yüklənir
  const wantArchive = req.query.arxiv === '1';
  const cutoff = Date.now() - ARCHIVE_AFTER_MS;
  const send = (items: { deadline: Date; status: string; myProgress?: { status: string }; assignees?: { status: string }[] }[]) => {
    const isArchived = (t: (typeof items)[number]) => {
      if (t.deadline.getTime() > cutoff) return false;
      if (t.myProgress) return t.myProgress.status === 'done';
      if (t.assignees) return t.assignees.length > 0 && t.assignees.every((a) => a.status === 'done');
      return t.status === 'done';
    };
    const archived = items.filter(isArchived);
    res.set('X-Archived-Count', String(archived.length));
    res.json(wantArchive ? archived : items.filter((t) => !isArchived(t)));
  };

  if (user.role === 'mentee') {
    const mentorId = approvedMentorId(user);
    const conditions: Record<string, unknown>[] = [{ type: 'personal', creatorId: user._id }];
    if (mentorId) {
      conditions.push({ type: 'group', mentorId, ...groupMemberFilter(user._id) }, { type: 'private', mentorId, assignedToId: user._id });
    }

    const tasks = await Task.find({ $or: conditions }).sort({ deadline: 1 });
    const progress = await TaskProgress.find({
      taskId: { $in: tasks.filter((t) => t.type !== 'personal').map((t) => t._id) },
      menteeId: user._id,
    });
    const byTask = new Map(progress.map((p) => [p.taskId.toString(), p]));

    send(
      tasks.map((t) =>
        t.type === 'personal'
          ? { ...taskJson(t), deadline: t.deadline, status: t.status }
          : { ...taskJson(t), deadline: t.deadline, status: t.status, myProgress: serializeProgress(byTask.get(t._id.toString()), t.deadline) }
      )
    );
    return;
  }

  // Mentor görünüşü: öz şəxsi tapşırıqları + mentilərə verdiyi tapşırıqlar
  const tasks = await Task.find({ $or: [{ creatorId: user._id }, { mentorId: user._id }] })
    .populate<{ assignedToId: { _id: unknown; fullName: string; email: string } | null }>('assignedToId', 'fullName email')
    .sort({ deadline: 1 });

  const mentees = await findApprovedMentees(user._id);
  const mentorTaskIds = tasks.filter((t) => t.type !== 'personal').map((t) => t._id);
  const progress = await TaskProgress.find({ taskId: { $in: mentorTaskIds } });
  const key = (taskId: unknown, menteeId: unknown) => `${String(taskId)}_${String(menteeId)}`;
  const byKey = new Map(progress.map((p) => [key(p.taskId, p.menteeId), p]));

  const person = (m: { _id: unknown; fullName: string; email: string }) => ({
    _id: String(m._id),
    fullName: m.fullName,
    email: m.email,
  });

  send(
    tasks.map((t) => {
      const obj = { ...taskJson(t as unknown as TaskDoc), deadline: t.deadline, status: t.status };
      if (t.type === 'personal') return obj;

      // Qrupda: cari təsdiqlənmiş mentilər (sonradan qoşulanlar da daxil). Fərdidə: təyin olunan menti.
      const people = t.type === 'group' ? mentees.filter((m) => groupIncludes(t, m._id)) : t.assignedToId ? [t.assignedToId] : [];
      return {
        ...obj,
        assignees: people.map((m) => ({
          mentee: person(m),
          ...serializeProgress(byKey.get(key(t._id, m._id)), t.deadline),
        })),
      };
    })
  );
});

// 3. Mentilərin irəliləyiş hesabatı (yalnız mentor)
router.get('/mentees-progress', async (req: AuthRequest, res) => {
  const user = currentUser(req);
  if (user.role !== 'mentor') {
    throw new HttpError(403, 'Bu məlumat yalnız mentorlar üçündür');
  }

  res.json(await menteesProgress(user._id));
});

// 4. İş statusu: şəxsi tapşırıqda sərbəst; mentor tapşırığında menti yalnız "görüləcək"/"icradadır" seçir
//    (tamamlamaq üçün təhvil verir, mentor təsdiqləyir). Təhvil verilmiş işi geri götürmək də buradandır.
router.patch('/:id/status', async (req: AuthRequest, res) => {
  const user = currentUser(req);
  const { status } = parse(statusSchema, req.body);
  const task = await loadTask(req.params.id);
  ensureVisible(user, task);

  if (task.type === 'personal') {
    if (!sameId(task.creatorId, user._id)) throw new HttpError(404, NOT_FOUND);
    task.status = status;
    await task.save();
    res.json({ taskId: task._id, status: task.status });
    return;
  }

  if (!isAssignedMentee(user, task)) {
    throw new HttpError(403, 'Mentor tapşırığın icra statusunu dəyişə bilməz, təhvili təsdiqləyə və ya düzəliş istəyə bilər');
  }
  if (status === 'done') {
    throw new HttpError(400, 'Tapşırığı tamamlamaq üçün onu təhvil verin, mentorunuz təsdiqləyəcək');
  }

  const progress = await progressFor(task._id, user._id);
  if (progress.status === 'done') {
    throw new HttpError(409, 'Bu tapşırıq artıq mentor tərəfindən təsdiqlənib');
  }

  const withdrawing = progress.status === 'submitted';
  // Status filtrdədir: oxuma ilə yazma arasında mentor qərar veribsə, üzərinə yazılmır
  const updated = await TaskProgress.findOneAndUpdate(
    { _id: progress._id, status: progress.status },
    {
      $set: { status, ...(withdrawing ? { submittedAt: null } : {}) },
      ...(withdrawing ? historyEntry('withdrawn', '', user._id) : {}),
    },
    { returnDocument: 'after' }
  );
  if (!updated) throw new HttpError(409, STATE_CHANGED);
  res.json({ taskId: task._id, status: updated.status });
});

// 5. Tapşırığı redaktə et (yalnız yaradan şəxs)
router.patch('/:id', async (req: AuthRequest, res) => {
  const user = currentUser(req);
  const data = parse(updateSchema, req.body);
  const task = await loadTask(req.params.id);
  ensureVisible(user, task);

  if (!sameId(task.creatorId, user._id)) {
    throw new HttpError(403, 'Bu tapşırığı redaktə etməyə icazəniz yoxdur');
  }

  const deadlineChanged = data.deadline !== undefined && data.deadline.getTime() !== task.deadline.getTime();
  if (deadlineChanged && data.deadline!.getTime() < Date.now() - 60_000) {
    throw new HttpError(400, 'Son tarix keçmiş tarix ola bilməz');
  }

  // Fərdi tapşırığı başqa mentiyə vermək: yalnız hələ təhvil verilməyibsə (yoxlama tarixçəsi itməsin)
  const previousAssignee = task.assignedToId;
  const assigneeChanged = data.assignedToId !== undefined && !sameId(data.assignedToId, task.assignedToId);
  if (assigneeChanged) {
    if (task.type !== 'private') {
      throw new HttpError(400, 'Mentini yalnız fərdi tapşırıqda dəyişmək olar');
    }
    const mentee = await User.exists({ _id: data.assignedToId, role: 'mentee', mentorId: user._id, mentorLinkStatus: 'approved' });
    if (!mentee) {
      throw new HttpError(400, 'Seçilən istifadəçi sizin təsdiqlənmiş mentiniz deyil');
    }
    const started = await TaskProgress.exists({ taskId: task._id, status: { $in: ['submitted', 'changes_requested', 'done'] } });
    if (started) {
      throw new HttpError(409, 'Menti işi artıq təhvil verib. Mentini dəyişmək üçün yeni tapşırıq yaradın');
    }
    task.assignedToId = new Types.ObjectId(data.assignedToId);
  }

  if (data.allowSharing !== undefined) {
    if (task.type !== 'group') throw new HttpError(400, GROUP_ONLY);
    task.allowSharing = data.allowSharing;
  }

  const removedFiles: IAttachment[] = [];
  if (data.attachments !== undefined) {
    const next = await resolveAttachments(user._id, data.attachments, task.attachments);
    removedFiles.push(...removedFrom(task.attachments, next));
    task.attachments = next;
  }

  if (data.title !== undefined) task.title = data.title;
  if (data.shortNote !== undefined) task.shortNote = data.shortNote;
  if (data.deadline !== undefined) task.deadline = data.deadline;
  if (deadlineChanged) task.reminderSentAt = null;
  await task.save();

  if (assigneeChanged) {
    // Köhnə mentinin (təhvil verilməmiş) icrasındakı fayllar da gedir
    const oldRows = await TaskProgress.find({ taskId: task._id }).select('attachments');
    removedFiles.push(...oldRows.flatMap((r) => r.attachments));
    await TaskProgress.deleteMany({ taskId: task._id });
    await Notification.deleteMany({ taskId: task._id, userId: previousAssignee });
    await ensureProgressRows(task._id, [task.assignedToId!]);
    await notify([task.assignedToId!], 'task_assigned', `Sizə fərdi tapşırıq verildi: ${quote(task.title)}`, task._id, {
      title: 'Yeni fərdi tapşırıq',
      body: quote(task.title),
    });
  }

  if (deadlineChanged && task.type !== 'personal' && !assigneeChanged) {
    // Yeni deadline üçün xatırlatma yenidən göndərilə bilsin və mentilər xəbərdar olsun
    await TaskProgress.updateMany({ taskId: task._id }, { $set: { reminderSentAt: null } });
    const rows = await TaskProgress.find({ taskId: task._id, status: { $ne: 'done' } }).select('menteeId');
    await notify(
      rows.map((r) => r.menteeId),
      'deadline_changed',
      `${quote(task.title)} tapşırığının son tarixi dəyişdirildi`,
      task._id,
      { body: quote(task.title) }
    );
  }

  await releaseFiles(removedFiles);
  res.json(taskJson(task));
});

// 6. Menti işi təhvil verir
router.post('/:id/submit', async (req: AuthRequest, res) => {
  const user = currentUser(req);
  const { submissionNote, attachments: refs, shareWithGroup } = parse(submitSchema, req.body);
  const task = await loadTask(req.params.id);
  ensureVisible(user, task);

  if (!isAssignedMentee(user, task)) {
    throw new HttpError(403, 'Bu tapşırığı təhvil verə bilməzsiniz');
  }
  if (shareWithGroup && task.type !== 'group') throw new HttpError(400, GROUP_ONLY);
  if (shareWithGroup && !task.allowSharing) throw new HttpError(400, SHARING_OFF);

  const progress = await progressFor(task._id, user._id);
  if (progress.status === 'done') {
    throw new HttpError(409, 'Bu tapşırıq artıq mentor tərəfindən təsdiqlənib');
  }

  const attachments = refs ? await resolveAttachments(user._id, refs, progress.attachments) : progress.attachments;
  if (!submissionNote && attachments.length === 0) throw new HttpError(400, SUBMIT_EMPTY);

  const now = new Date();
  const updated = await TaskProgress.findOneAndUpdate(
    { _id: progress._id, status: progress.status },
    {
      $set: { status: 'submitted', submissionNote, submittedAt: now, attachments, ...(shareWithGroup === undefined ? {} : shareFields(shareWithGroup)) },
      ...historyEntry('submitted', submissionNote, user._id),
    },
    { returnDocument: 'after' }
  );
  if (!updated) throw new HttpError(409, STATE_CHANGED);
  await releaseFiles(removedFrom(progress.attachments, attachments));

  const late = now.getTime() > task.deadline.getTime();
  await notify(
    [task.mentorId!],
    'task_submitted',
    `${user.fullName} ${quote(task.title)} tapşırığını təhvil verdi${late ? ' (gecikmə ilə)' : ''}`,
    task._id,
    { body: `${user.fullName}: ${quote(task.title)}${late ? ' (gecikmə ilə)' : ''}` }
  );

  res.json({ taskId: task._id, progress: serializeProgress(updated, task.deadline) });
});

// 7. Mentor təhvili təsdiqləyir və ya düzəliş istəyir
router.post('/:id/review', async (req: AuthRequest, res) => {
  const user = currentUser(req);
  const { menteeId: rawMenteeId, decision, feedback } = parse(reviewSchema, req.body);
  const task = await loadTask(req.params.id);

  if (!isTaskMentor(user, task)) throw new HttpError(404, NOT_FOUND);
  if (task.type === 'personal') throw new HttpError(400, 'Şəxsi tapşırıq yoxlanılmır');

  const menteeId = rawMenteeId ?? (task.type === 'private' ? task.assignedToId?.toString() : undefined);
  if (!menteeId) throw new HttpError(400, 'Menti seçilməlidir');
  if (task.type === 'private' && !sameId(task.assignedToId, menteeId)) {
    throw new HttpError(400, 'Bu tapşırıq həmin mentiyə aid deyil');
  }

  const mentee = await User.findOne({ _id: menteeId, role: 'mentee', mentorId: user._id, mentorLinkStatus: 'approved' });
  if (!mentee) throw new HttpError(400, 'Seçilən istifadəçi sizin mentiniz deyil');
  if (task.type === 'group' && !groupIncludes(task, mentee._id)) throw new HttpError(400, 'Bu tapşırıq həmin mentiyə aid deyil');

  const progress = await progressFor(task._id, mentee._id);
  if (progress.status === 'done') {
    throw new HttpError(409, 'Bu təhvil artıq təsdiqlənib');
  }
  if (progress.status !== 'submitted') {
    throw new HttpError(409, 'Yalnız təhvil verilmiş iş yoxlanıla bilər');
  }

  const status = decision === 'approve' ? 'done' : 'changes_requested';
  // Menti bu arada təhvili geri götürübsə, filtr uyğun gəlmir
  const updated = await TaskProgress.findOneAndUpdate(
    { _id: progress._id, status: 'submitted' },
    {
      $set: { status, mentorFeedback: feedback, reviewedAt: new Date() },
      ...historyEntry(decision === 'approve' ? 'approved' : 'changes_requested', feedback, user._id),
    },
    { returnDocument: 'after' }
  );
  if (!updated) throw new HttpError(409, STATE_CHANGED);

  await notify(
    [mentee._id],
    decision === 'approve' ? 'task_approved' : 'changes_requested',
    decision === 'approve'
      ? `Mentorunuz ${quote(task.title)} tapşırığını təsdiqlədi`
      : `Mentorunuz ${quote(task.title)} tapşırığında düzəliş istəyir`,
    task._id,
    { body: quote(task.title) }
  );

  res.json({ taskId: task._id, menteeId: mentee._id.toString(), progress: serializeProgress(updated, task.deadline) });
});

/** Şərh yazışmasının tərəfləri: hansı mentinin icrası, qarşı tərəf kimdir, yazan hansı tərəfdir */
const commentParties = async (user: ReturnType<typeof currentUser>, task: Awaited<ReturnType<typeof loadTask>>, rawMenteeId?: string) => {
  if (task.type === 'personal') throw new HttpError(400, 'Şəxsi tapşırığa şərh yazılmır');
  let menteeId: Types.ObjectId | string | null | undefined;
  let recipient: Types.ObjectId | null;
  if (isTaskMentor(user, task)) {
    menteeId = rawMenteeId ?? (task.type === 'private' ? task.assignedToId : undefined);
    if (!menteeId) throw new HttpError(400, 'Menti seçilməlidir');
    const mentee = await User.findOne({ _id: menteeId, role: 'mentee', mentorId: user._id, mentorLinkStatus: 'approved' });
    const assigned = task.type === 'group' ? !!mentee && groupIncludes(task, mentee._id) : sameId(task.assignedToId, menteeId);
    if (!mentee || !assigned) throw new HttpError(400, 'Bu tapşırıq həmin mentiyə aid deyil');
    recipient = mentee._id;
  } else if (isAssignedMentee(user, task)) {
    menteeId = user._id;
    recipient = task.mentorId;
  } else {
    throw new HttpError(403, 'Bu tapşırığa şərh yaza bilməzsiniz');
  }
  const seenField = isTaskMentor(user, task) ? 'mentorSeenAt' : 'menteeSeenAt';
  return { menteeId, recipient, seenField };
};

// 7b. Şərh: menti öz icrasına, mentor seçilmiş mentinin icrasına yazır; qarşı tərəf bildiriş alır
router.post('/:id/comments', async (req: AuthRequest, res) => {
  const user = currentUser(req);
  const { text, menteeId: rawMenteeId } = parse(commentSchema, req.body);
  const task = await loadTask(req.params.id);
  ensureVisible(user, task);
  const { menteeId, recipient, seenField } = await commentParties(user, task, rawMenteeId);

  await progressFor(task._id, menteeId);
  const at = new Date();
  // Yazan öz yazışmasını görüb: onun üçün yeni şərh sayı sıfırlanır
  const updated = await TaskProgress.findOneAndUpdate(
    { taskId: task._id, menteeId },
    { $push: { comments: { $each: [{ by: user._id, text, at }], $slice: -COMMENT_LIMIT } }, $set: { [seenField]: at } },
    { returnDocument: 'after' }
  );

  const snippet = text.length > 80 ? `${text.slice(0, 77)}...` : text;
  await notify(
    [recipient!],
    'comment',
    `${user.fullName} ${quote(task.title)} tapşırığına şərh yazdı: ${snippet}`,
    task._id,
    { body: `${user.fullName} · ${quote(task.title)}: ${snippet}` }
  );
  res.status(201).json(serializeProgress(updated, task.deadline));
});

// 7c. Şərhlər oxundu: yeni şərh sayını sıfırlamaq üçün baxış vaxtı yazılır
router.post('/:id/comments/seen', async (req: AuthRequest, res) => {
  const user = currentUser(req);
  const { menteeId: rawMenteeId } = parse(seenSchema, req.body ?? {});
  const task = await loadTask(req.params.id);
  ensureVisible(user, task);
  const { menteeId, seenField } = await commentParties(user, task, rawMenteeId);

  await progressFor(task._id, menteeId);
  const updated = await TaskProgress.findOneAndUpdate({ taskId: task._id, menteeId }, { $set: { [seenField]: new Date() } }, { returnDocument: 'after' });
  res.json(serializeProgress(updated, task.deadline));
});

// 7d. Menti təhvilini qrupla paylaşır və ya paylaşmanı dayandırır (təhvildən sonra istənilən vaxt)
router.patch('/:id/share', async (req: AuthRequest, res) => {
  const user = currentUser(req);
  const { share } = parse(shareSchema, req.body);
  const task = await loadTask(req.params.id);
  ensureVisible(user, task);

  if (!isAssignedMentee(user, task)) throw new HttpError(403, 'Yalnız öz təhvilinizi paylaşa bilərsiniz');
  if (task.type !== 'group') throw new HttpError(400, GROUP_ONLY);
  // Dayandırmaq həmişə olar; açmaq yalnız mentor icazə veribsə və iş təhvil verilibsə
  if (share && !task.allowSharing) throw new HttpError(400, SHARING_OFF);

  const filter = share
    ? { taskId: task._id, menteeId: user._id, status: { $in: ['submitted' as const, 'changes_requested' as const, 'done' as const] } }
    : { taskId: task._id, menteeId: user._id };
  const updated = await TaskProgress.findOneAndUpdate(filter, { $set: shareFields(share) }, { returnDocument: 'after' });
  if (!updated) throw new HttpError(409, 'Əvvəlcə işi təhvil verin, sonra paylaşa bilərsiniz');
  res.json({ taskId: task._id, progress: serializeProgress(updated, task.deadline) });
});

// 7e. Mentor paylaşılmış və təsdiqlənmiş işi "Nümunə iş" seçir (və ya seçimi götürür)
router.post('/:id/feature', async (req: AuthRequest, res) => {
  const user = currentUser(req);
  const { menteeId, featured } = parse(featureSchema, req.body);
  const task = await loadTask(req.params.id);

  if (!isTaskMentor(user, task)) throw new HttpError(404, NOT_FOUND);
  if (task.type !== 'group') throw new HttpError(400, GROUP_ONLY);
  if (featured && !task.allowSharing) throw new HttpError(400, SHARING_OFF);

  // Paylaşma və status filtrdədir: menti eyni anda paylaşmanı bağlayıbsa, seçim yazılmır
  const filter = featured ? { taskId: task._id, menteeId, shareWithGroup: true, status: 'done' as const } : { taskId: task._id, menteeId };
  const featuredAt = featured ? new Date() : null;
  const before = await TaskProgress.findOneAndUpdate(filter, { $set: { featuredAt } }, { returnDocument: 'before' });
  if (!before) throw new HttpError(409, 'Yalnız menti tərəfindən paylaşılmış və təsdiqlənmiş iş nümunə seçilə bilər');

  // Bildiriş yalnız ilk seçimdə: təkrar basanda müəllifə yenidən getmir
  if (featured && !before.featuredAt) {
    await notify([before.menteeId], 'submission_featured', `Mentorunuz ${quote(task.title)} tapşırığındakı işinizi qrupa nümunə kimi seçdi`, task._id, {
      body: quote(task.title),
    });
  }
  before.featuredAt = featuredAt;
  res.json({ taskId: task._id, menteeId, progress: serializeProgress(before, task.deadline) });
});

/**
 * Qrup yoldaşlarının paylaşdığı işlər. Yalnız bu siyahı sahələri göndərilir:
 * mentor rəyi, şərhlər, tarixçə, e-poçt və gecikmə qeydi heç vaxt başqa mentiyə getmir.
 */
const serializeSharedSubmission = (p: ITaskProgress, author: { _id: unknown; fullName: string }) => ({
  author: { id: String(author._id), fullName: author.fullName },
  submissionNote: p.submissionNote,
  submittedAt: p.submittedAt,
  featured: !!p.featuredAt,
  attachments: serializeAttachments(p.attachments, SHARED_URL_TTL_S),
});

// 7f. Qrup nümunələri: paylaşılmış və mentor tərəfindən təsdiqlənmiş təhvillər
router.get('/:id/shared', async (req: AuthRequest, res) => {
  const user = currentUser(req);
  const task = await loadTask(req.params.id);
  ensureVisible(user, task);

  const isMentor = isTaskMentor(user, task);
  if (!isMentor && !isAssignedMentee(user, task)) throw new HttpError(404, NOT_FOUND);
  if (task.type !== 'group' || !task.allowSharing) {
    res.json([]);
    return;
  }

  const filter: Record<string, unknown> = { taskId: task._id, shareWithGroup: true, status: 'done', menteeId: { $ne: user._id } };
  if (!isMentor) {
    // Öz işini hələ təhvil verməyən yalnız mentorun seçdiyi nümunələri görür: hazır işi köçürmək olmasın
    const own = await TaskProgress.findOne({ taskId: task._id, menteeId: user._id }).select('status');
    if (!own || own.status === 'todo' || own.status === 'in_progress') filter.featuredAt = { $ne: null };
  }
  const rows = await TaskProgress.find(filter).sort({ featuredAt: -1, submittedAt: 1 });

  // Müəllif hələ də bu mentorun təsdiqlənmiş, aktiv mentisi və tapşırığın iştirakçısı olmalıdır
  const authors = await User.find({
    _id: { $in: rows.map((r) => r.menteeId) },
    role: 'mentee',
    mentorId: task.mentorId,
    mentorLinkStatus: 'approved',
    deactivatedAt: null,
  }).select('fullName');
  const byId = new Map(authors.filter((a) => groupIncludes(task, a._id)).map((a) => [String(a._id), a]));

  res.json(rows.flatMap((r) => {
    const author = byId.get(String(r.menteeId));
    return author ? [serializeSharedSubmission(r, author)] : [];
  }));
});

// 8. Tapşırığı sil (yalnız yaradan şəxs)
router.delete('/:id', async (req: AuthRequest, res) => {
  const user = currentUser(req);
  const task = await loadTask(req.params.id);
  ensureVisible(user, task);

  if (!sameId(task.creatorId, user._id)) {
    throw new HttpError(403, 'Yalnız öz yaratdığınız tapşırığı silə bilərsiniz');
  }

  const rows = await TaskProgress.find({ taskId: task._id }).select('attachments');
  const files = [...task.attachments, ...rows.flatMap((r) => r.attachments)];
  await TaskProgress.deleteMany({ taskId: task._id });
  await Notification.deleteMany({ taskId: task._id });
  await task.deleteOne();
  await releaseFiles(files);
  res.json({ message: 'Tapşırıq silindi', id: task._id });
});

export default router;
