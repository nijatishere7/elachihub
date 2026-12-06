import Task, { groupIncludes } from '../models/Task';
import TaskProgress from '../models/TaskProgress';
import User from '../models/User';
import type { Types } from 'mongoose';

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

  // 3) Fərdi tapşırıqlar və 4) təsdiqlənmiş mentilərin qrup tapşırıqları üçün icra sənədi yoxdursa yaradılır
  //    (xatırlatmalar bunlara əsaslanır). Hamısı bir bulkWrite ilə, hər tapşırıq/menti üçün ayrıca sorğu yox.
  const [privateTasks, groupTasks, mentees] = await Promise.all([
    Task.find({ type: 'private', assignedToId: { $ne: null } }).select('assignedToId'),
    Task.find({ type: 'group' }).select('mentorId memberIds'),
    User.find({ role: 'mentee', mentorLinkStatus: 'approved', mentorId: { $ne: null } }).select('mentorId'),
  ]);

  const groupTasksOf = new Map<string, typeof groupTasks>();
  for (const t of groupTasks) {
    const key = String(t.mentorId);
    groupTasksOf.set(key, [...(groupTasksOf.get(key) ?? []), t]);
  }

  const pairs: [Types.ObjectId, Types.ObjectId][] = [
    ...privateTasks.map((t): [Types.ObjectId, Types.ObjectId] => [t._id, t.assignedToId!]),
    ...mentees.flatMap((m) =>
      (groupTasksOf.get(String(m.mentorId)) ?? [])
        .filter((t) => groupIncludes(t, m._id))
        .map((t): [Types.ObjectId, Types.ObjectId] => [t._id, m._id])
    ),
  ];
  if (pairs.length > 0) {
    await TaskProgress.bulkWrite(
      pairs.map(([taskId, menteeId]) => ({
        updateOne: {
          filter: { taskId, menteeId },
          update: { $setOnInsert: { taskId, menteeId, status: 'todo' as const } },
          upsert: true,
        },
      })),
      { ordered: false }
    );
  }
};
