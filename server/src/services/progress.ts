import mongoose from 'mongoose';
import Task, { type TaskStatus } from '../models/Task';
import TaskProgress, { type ITaskProgress } from '../models/TaskProgress';

type Id = mongoose.Types.ObjectId | string;
const oid = (id: Id) => new mongoose.Types.ObjectId(String(id));

/** Tapşırıq üçün göstərilən mentilərin icra sənədlərini yaradır (mövcud olanlara toxunmur) */
export const ensureProgressRows = async (taskId: Id, menteeIds: Id[]): Promise<void> => {
  if (menteeIds.length === 0) return;
  await TaskProgress.bulkWrite(
    menteeIds.map((id) => ({
      updateOne: {
        filter: { taskId: oid(taskId), menteeId: oid(id) },
        update: { $setOnInsert: { taskId: oid(taskId), menteeId: oid(id), status: 'todo' as TaskStatus } },
        upsert: true,
      },
    }))
  );
};

/** Yeni təsdiqlənmiş menti üçün mentorun mövcud qrup tapşırıqlarına icra sənədləri yaradır */
export const ensureProgressForNewMentee = async (mentorId: Id, menteeId: Id): Promise<void> => {
  const groupTasks = await Task.find({ type: 'group', mentorId }).select('_id');
  if (groupTasks.length === 0) return;
  await TaskProgress.bulkWrite(
    groupTasks.map((t) => ({
      updateOne: {
        filter: { taskId: t._id, menteeId: oid(menteeId) },
        update: { $setOnInsert: { taskId: t._id, menteeId: oid(menteeId), status: 'todo' as TaskStatus } },
        upsert: true,
      },
    }))
  );
};

/** İcra məlumatını client üçün hazırlayır */
export const serializeProgress = (p: Partial<ITaskProgress> | null | undefined, deadline: Date) => {
  const submittedAt = p?.submittedAt ?? null;
  return {
    status: (p?.status ?? 'todo') as TaskStatus,
    submissionNote: p?.submissionNote ?? '',
    submittedAt,
    mentorFeedback: p?.mentorFeedback ?? '',
    reviewedAt: p?.reviewedAt ?? null,
    isLate: !!submittedAt && submittedAt.getTime() > deadline.getTime(),
    history: (p?.history ?? []).map((h) => ({
      action: h.action,
      note: h.note,
      by: h.by.toString(),
      at: h.at,
    })),
  };
};
