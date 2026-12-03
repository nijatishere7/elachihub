import Task from '../models/Task';
import TaskProgress from '../models/TaskProgress';
import User from '../models/User';
import { ensureProgressForNewMentee, ensureProgressRows } from '../services/progress';

/**
 * Köhnə versiyalardan qalan məlumatları yeni sxemə uyğunlaşdırır. Hər addım təkrar işləsə də zərərsizdir.
 */
export const runMigrations = async (): Promise<void> => {
  // 1) Əvvəl menti kodla birbaşa mentora bağlanırdı: mövcud əlaqələr təsdiqlənmiş sayılır
  const linked = await User.updateMany(
    { role: 'mentee', mentorId: { $ne: null }, mentorLinkStatus: { $exists: false } },
    { $set: { mentorLinkStatus: 'approved' } }
  );
  if (linked.modifiedCount > 0) {
    console.log(`[migration] ${linked.modifiedCount} menti-mentor əlaqəsi təsdiqlənmiş kimi qeyd olundu`);
  }

  // 2) Fərdi tapşırıqların icrası Task sənədindən TaskProgress-ə köçürülür
  const legacyPrivate = await Task.collection
    .find({ type: 'private', assignedToId: { $ne: null }, $or: [{ submissionNote: { $exists: true } }, { mentorFeedback: { $exists: true } }] })
    .toArray();
  if (legacyPrivate.length > 0) {
    await TaskProgress.bulkWrite(
      legacyPrivate.map((t) => ({
        updateOne: {
          filter: { taskId: t._id, menteeId: t.assignedToId },
          update: {
            $setOnInsert: {
              taskId: t._id,
              menteeId: t.assignedToId,
              status: t.status ?? 'todo',
              submissionNote: t.submissionNote ?? '',
              mentorFeedback: t.mentorFeedback ?? '',
            },
          },
          upsert: true,
        },
      }))
    );
    console.log(`[migration] ${legacyPrivate.length} fərdi tapşırığın icrası yeni formata köçürüldü`);
  }
  await Task.collection.updateMany(
    { $or: [{ submissionNote: { $exists: true } }, { mentorFeedback: { $exists: true } }] },
    { $unset: { submissionNote: '', mentorFeedback: '' } }
  );

  // 3) Fərdi tapşırıqlar üçün icra sənədi yoxdursa yaradılır
  const privateTasks = await Task.find({ type: 'private', assignedToId: { $ne: null } }).select('assignedToId');
  for (const t of privateTasks) {
    await ensureProgressRows(t._id, [t.assignedToId!]);
  }

  // 4) Qrup tapşırıqları üçün hər təsdiqlənmiş mentinin icra sənədi olsun (xatırlatmalar bunlara əsaslanır)
  const mentees = await User.find({ role: 'mentee', mentorLinkStatus: 'approved', mentorId: { $ne: null } }).select('mentorId');
  for (const m of mentees) {
    await ensureProgressForNewMentee(m.mentorId!, m._id);
  }
};
