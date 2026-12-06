import { Router } from 'express';
import { z } from 'zod';
import { Types } from 'mongoose';
import Task, { OPEN_STATUSES, TASK_TYPES, type TaskDoc } from '../models/Task';
import TaskProgress, { HISTORY_LIMIT, type HistoryAction } from '../models/TaskProgress';
import Notification from '../models/Notification';
import User, { approvedMentorId, findApprovedMentees, type UserDoc } from '../models/User';
import { protect, requirePasswordChanged, currentUser, type AuthRequest } from '../middleware/auth';
import { HttpError, objectId, parse } from '../utils/http';
import { ensureProgressRows, menteesProgress, serializeProgress } from '../services/progress';
import { notify, quote } from '../services/notifications';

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
});

const updateSchema = z.object({
  title: titleSchema.optional(),
  shortNote: noteSchema.optional(),
  deadline: deadlineSchema.optional(),
  assignedToId: objectId.optional(),
});

const statusSchema = z.object({
  status: z.enum(['todo', 'in_progress', 'done'], { message: 'Status yanlışdır' }),
});

const submitSchema = z.object({
  submissionNote: noteSchema.min(1, { message: 'Təhvil qeydi yazın: gördüyünüz iş haqqında qısa izah və ya link' }),
});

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
  if (task.type === 'group') return true;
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

const historyEntry = (action: HistoryAction, note: string, by: unknown) => ({
  $push: { history: { $each: [{ action, note, by, at: new Date() }], $slice: -HISTORY_LIMIT } },
});

/** Mentinin bu tapşırıq üzrə icra sənədi (yoxdursa yaradılır) */
const progressFor = async (taskId: unknown, menteeId: unknown) =>
  TaskProgress.findOneAndUpdate(
    { taskId, menteeId },
    { $setOnInsert: { taskId, menteeId, status: 'todo' } },
    { new: true, upsert: true }
  );

/** Client-ə göndərilən tapşırıq obyektindən daxili sahələri çıxarır */
const taskJson = (t: TaskDoc) => {
  const { reminderSentAt: _r, __v: _v, ...rest } = t.toObject() as unknown as Record<string, unknown>;
  return rest;
};

// ---------- Route-lar ----------

// 1. Yeni tapşırıq yarat
router.post('/', async (req: AuthRequest, res) => {
  const user = currentUser(req);
  const data = parse(createSchema, req.body);

  if (data.deadline.getTime() < Date.now() - 60_000) {
    throw new HttpError(400, 'Son tarix keçmiş tarix ola bilməz');
  }

  const base = { title: data.title, shortNote: data.shortNote, creatorId: user._id, deadline: data.deadline };

  if (data.type === 'personal') {
    const task = await Task.create({ ...base, type: 'personal' });
    res.status(201).json(taskJson(task));
    return;
  }

  if (user.role !== 'mentor') {
    throw new HttpError(403, 'Qrup və fərdi tapşırıq yaratmaq yalnız mentorlar üçündür');
  }

  if (data.type === 'group') {
    const task = await Task.create({ ...base, type: 'group', mentorId: user._id });
    const mentees = await findApprovedMentees(user._id);
    const ids = mentees.map((m) => m._id);
    await ensureProgressRows(task._id, ids);
    await notify(ids, 'task_assigned', `Yeni qrup tapşırığı: ${quote(task.title)}`, task._id);
    res.status(201).json(taskJson(task));
    return;
  }

  if (!data.assignedToId) {
    throw new HttpError(400, 'Fərdi tapşırıq üçün menti seçilməlidir');
  }
  const mentee = await User.exists({
    _id: data.assignedToId,
    role: 'mentee',
    mentorId: user._id,
    mentorLinkStatus: 'approved',
  });
  if (!mentee) {
    throw new HttpError(400, 'Seçilən istifadəçi sizin təsdiqlənmiş mentiniz deyil');
  }

  const task = await Task.create({ ...base, type: 'private', mentorId: user._id, assignedToId: data.assignedToId });
  await ensureProgressRows(task._id, [data.assignedToId]);
  await notify([data.assignedToId], 'task_assigned', `Sizə fərdi tapşırıq verildi: ${quote(task.title)}`, task._id);
  res.status(201).json(taskJson(task));
});

// 2. İstifadəçinin görə biləcəyi tapşırıqlar
router.get('/', async (req: AuthRequest, res) => {
  const user = currentUser(req);

  if (user.role === 'mentee') {
    const mentorId = approvedMentorId(user);
    const conditions: Record<string, unknown>[] = [{ type: 'personal', creatorId: user._id }];
    if (mentorId) {
      conditions.push({ type: 'group', mentorId }, { type: 'private', mentorId, assignedToId: user._id });
    }

    const tasks = await Task.find({ $or: conditions }).sort({ deadline: 1 });
    const progress = await TaskProgress.find({
      taskId: { $in: tasks.filter((t) => t.type !== 'personal').map((t) => t._id) },
      menteeId: user._id,
    });
    const byTask = new Map(progress.map((p) => [p.taskId.toString(), p]));

    res.json(
      tasks.map((t) =>
        t.type === 'personal'
          ? taskJson(t)
          : { ...taskJson(t), myProgress: serializeProgress(byTask.get(t._id.toString()), t.deadline) }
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

  res.json(
    tasks.map((t) => {
      const { reminderSentAt: _r, __v: _v, ...obj } = t.toObject() as unknown as Record<string, unknown>;
      if (t.type === 'personal') return obj;

      // Qrupda: cari təsdiqlənmiş mentilər (sonradan qoşulanlar da daxil). Fərdidə: təyin olunan menti.
      const people = t.type === 'group' ? mentees : t.assignedToId ? [t.assignedToId] : [];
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
    { new: true }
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

  if (data.title !== undefined) task.title = data.title;
  if (data.shortNote !== undefined) task.shortNote = data.shortNote;
  if (data.deadline !== undefined) task.deadline = data.deadline;
  if (deadlineChanged) task.reminderSentAt = null;
  await task.save();

  if (assigneeChanged) {
    await TaskProgress.deleteMany({ taskId: task._id });
    await Notification.deleteMany({ taskId: task._id, userId: previousAssignee });
    await ensureProgressRows(task._id, [task.assignedToId!]);
    await notify([task.assignedToId!], 'task_assigned', `Sizə fərdi tapşırıq verildi: ${quote(task.title)}`, task._id);
  }

  if (deadlineChanged && task.type !== 'personal' && !assigneeChanged) {
    // Yeni deadline üçün xatırlatma yenidən göndərilə bilsin və mentilər xəbərdar olsun
    await TaskProgress.updateMany({ taskId: task._id }, { $set: { reminderSentAt: null } });
    const rows = await TaskProgress.find({ taskId: task._id, status: { $ne: 'done' } }).select('menteeId');
    await notify(
      rows.map((r) => r.menteeId),
      'deadline_changed',
      `${quote(task.title)} tapşırığının son tarixi dəyişdirildi`,
      task._id
    );
  }

  res.json(taskJson(task));
});

// 6. Menti işi təhvil verir
router.post('/:id/submit', async (req: AuthRequest, res) => {
  const user = currentUser(req);
  const { submissionNote } = parse(submitSchema, req.body);
  const task = await loadTask(req.params.id);
  ensureVisible(user, task);

  if (!isAssignedMentee(user, task)) {
    throw new HttpError(403, 'Bu tapşırığı təhvil verə bilməzsiniz');
  }

  const progress = await progressFor(task._id, user._id);
  if (progress.status === 'done') {
    throw new HttpError(409, 'Bu tapşırıq artıq mentor tərəfindən təsdiqlənib');
  }

  const now = new Date();
  const updated = await TaskProgress.findOneAndUpdate(
    { _id: progress._id, status: progress.status },
    {
      $set: { status: 'submitted', submissionNote, submittedAt: now },
      ...historyEntry('submitted', submissionNote, user._id),
    },
    { new: true }
  );
  if (!updated) throw new HttpError(409, STATE_CHANGED);

  const late = now.getTime() > task.deadline.getTime();
  await notify(
    [task.mentorId!],
    'task_submitted',
    `${user.fullName} ${quote(task.title)} tapşırığını təhvil verdi${late ? ' (gecikmə ilə)' : ''}`,
    task._id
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
    { new: true }
  );
  if (!updated) throw new HttpError(409, STATE_CHANGED);

  await notify(
    [mentee._id],
    decision === 'approve' ? 'task_approved' : 'changes_requested',
    decision === 'approve'
      ? `Mentorunuz ${quote(task.title)} tapşırığını təsdiqlədi`
      : `Mentorunuz ${quote(task.title)} tapşırığında düzəliş istəyir`,
    task._id
  );

  res.json({ taskId: task._id, menteeId: mentee._id.toString(), progress: serializeProgress(updated, task.deadline) });
});

// 8. Tapşırığı sil (yalnız yaradan şəxs)
router.delete('/:id', async (req: AuthRequest, res) => {
  const user = currentUser(req);
  const task = await loadTask(req.params.id);
  ensureVisible(user, task);

  if (!sameId(task.creatorId, user._id)) {
    throw new HttpError(403, 'Yalnız öz yaratdığınız tapşırığı silə bilərsiniz');
  }

  await TaskProgress.deleteMany({ taskId: task._id });
  await Notification.deleteMany({ taskId: task._id });
  await task.deleteOne();
  res.json({ message: 'Tapşırıq silindi', id: task._id });
});

export default router;
