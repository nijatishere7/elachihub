import mongoose, { Schema, HydratedDocument } from 'mongoose';
import { TASK_STATUSES, type TaskStatus } from './Task';
import { AttachmentSchema, type IAttachment } from './Attachment';

export type HistoryAction = 'submitted' | 'withdrawn' | 'approved' | 'changes_requested';

export interface IHistoryEntry {
  action: HistoryAction;
  note: string;
  by: mongoose.Types.ObjectId;
  at: Date;
}

/** Mentor ilə menti arasında tapşırıq üzrə qısa yazışma */
export interface IComment {
  by: mongoose.Types.ObjectId;
  text: string;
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
  comments: IComment[];
  // Şərhləri sonuncu dəfə nə vaxt görüblər: yeni şərh sayı bundan sonrakı qarşı tərəf şərhləridir
  mentorSeenAt: Date | null;
  menteeSeenAt: Date | null;
  // Mentinin təhvilə əlavə etdiyi fayllar
  attachments: IAttachment[];
  // Menti işini qrup yoldaşlarına nümunə kimi açıb (yalnız qrup tapşırığında, susmaya görə bağlı)
  shareWithGroup: boolean;
  sharedAt: Date | null;
  // Mentor bu paylaşılmış işi "Nümunə iş" seçib; paylaşma bağlananda silinir
  featuredAt: Date | null;
}

export type TaskProgressDoc = HydratedDocument<ITaskProgress>;

export const HISTORY_LIMIT = 50;
export const COMMENT_LIMIT = 100;

const HistorySchema = new Schema<IHistoryEntry>(
  {
    action: { type: String, enum: ['submitted', 'withdrawn', 'approved', 'changes_requested'], required: true },
    note: { type: String, default: '', maxlength: 2000 },
    by: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    at: { type: Date, required: true },
  },
  { _id: false }
);

const CommentSchema = new Schema<IComment>(
  {
    by: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    text: { type: String, required: true, trim: true, maxlength: 1000 },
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
    comments: { type: [CommentSchema], default: [] },
    mentorSeenAt: { type: Date, default: null },
    menteeSeenAt: { type: Date, default: null },
    attachments: { type: [AttachmentSchema], default: [] },
    shareWithGroup: { type: Boolean, default: false },
    sharedAt: { type: Date, default: null },
    featuredAt: { type: Date, default: null },
  },
  { timestamps: true }
);

TaskProgressSchema.index({ taskId: 1, menteeId: 1 }, { unique: true });
TaskProgressSchema.index({ menteeId: 1 });
TaskProgressSchema.index({ taskId: 1, shareWithGroup: 1 });

export default mongoose.model<ITaskProgress>('TaskProgress', TaskProgressSchema);
