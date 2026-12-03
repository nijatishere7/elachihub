import mongoose, { Schema, HydratedDocument } from 'mongoose';
import { TASK_STATUSES, type TaskStatus } from './Task';

export type HistoryAction = 'submitted' | 'withdrawn' | 'approved' | 'changes_requested';

export interface IHistoryEntry {
  action: HistoryAction;
  note: string;
  by: mongoose.Types.ObjectId;
  at: Date;
}

/** Mentor tapşırığında (qrup və ya fərdi) bir mentinin icrası: status, təhvil, mentor qərarı, tarixçə */
export interface ITaskProgress {
  taskId: mongoose.Types.ObjectId;
  menteeId: mongoose.Types.ObjectId;
  status: TaskStatus;
  submissionNote: string;
  submittedAt: Date | null;
  mentorFeedback: string;
  reviewedAt: Date | null;
  reminderSentAt: Date | null;
  history: IHistoryEntry[];
}

export type TaskProgressDoc = HydratedDocument<ITaskProgress>;

export const HISTORY_LIMIT = 50;

const HistorySchema = new Schema<IHistoryEntry>(
  {
    action: { type: String, enum: ['submitted', 'withdrawn', 'approved', 'changes_requested'], required: true },
    note: { type: String, default: '', maxlength: 2000 },
    by: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    at: { type: Date, required: true },
  },
  { _id: false }
);

const TaskProgressSchema = new Schema<ITaskProgress>(
  {
    taskId: { type: Schema.Types.ObjectId, ref: 'Task', required: true },
    menteeId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    status: { type: String, enum: TASK_STATUSES, default: 'todo' },
    submissionNote: { type: String, default: '', trim: true, maxlength: 2000 },
    submittedAt: { type: Date, default: null },
    mentorFeedback: { type: String, default: '', trim: true, maxlength: 2000 },
    reviewedAt: { type: Date, default: null },
    reminderSentAt: { type: Date, default: null },
    history: { type: [HistorySchema], default: [] },
  },
  { timestamps: true }
);

TaskProgressSchema.index({ taskId: 1, menteeId: 1 }, { unique: true });
TaskProgressSchema.index({ menteeId: 1 });

export default mongoose.model<ITaskProgress>('TaskProgress', TaskProgressSchema);
