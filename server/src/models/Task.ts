import mongoose, { Schema, HydratedDocument } from 'mongoose';
import { AttachmentSchema, type IAttachment } from './Attachment';

/**
 * group    – mentorun bütün (təsdiqlənmiş) mentilərinə
 * private  – mentorun yalnız bir mentisinə ("fərdi")
 * personal – istifadəçinin özü üçün ("şəxsi")
 *
 * Mentor tapşırıqlarında (group, private) hər mentinin icrası ayrıca TaskProgress sənədində saxlanılır.
 * Task.status yalnız şəxsi tapşırıqlar üçün istifadə olunur.
 */
export type TaskType = 'group' | 'private' | 'personal';

/**
 * todo → in_progress → submitted (menti təhvil verdi) → done (mentor təsdiqlədi)
 *                                  ↘ changes_requested (mentor düzəliş istədi) → yenidən submitted
 * Şəxsi tapşırıqlarda yalnız todo / in_progress / done.
 */
export type TaskStatus = 'todo' | 'in_progress' | 'submitted' | 'changes_requested' | 'done';

export const TASK_TYPES = ['group', 'private', 'personal'] as const;
export const TASK_STATUSES = ['todo', 'in_progress', 'submitted', 'changes_requested', 'done'] as const;
/** Hələ təhvil verilməmiş (açıq) statuslar */
export const OPEN_STATUSES: TaskStatus[] = ['todo', 'in_progress', 'changes_requested'];

export interface ITask {
  title: string;
  shortNote: string;
  type: TaskType;
  creatorId: mongoose.Types.ObjectId;
  mentorId: mongoose.Types.ObjectId | null;
  assignedToId: mongoose.Types.ObjectId | null;
  // Qrup tapşırığı: boşdursa bütün qrupa, doludursa yalnız seçilmiş mentilərə aiddir
  memberIds: mongoose.Types.ObjectId[];
  deadline: Date;
  // Yalnız şəxsi tapşırıqlar üçün
  status: TaskStatus;
  reminderSentAt: Date | null;
  // Mentorun (və ya şəxsi tapşırıqda sahibin) əlavə etdiyi materiallar
  attachments: IAttachment[];
  // Qrup tapşırığı: mentilər təhvillərini qrupla paylaşa bilərmi
  allowSharing: boolean;
}

export type TaskDoc = HydratedDocument<ITask>;

const TaskSchema = new Schema<ITask>(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    shortNote: { type: String, default: '', trim: true, maxlength: 2000 },
    type: { type: String, enum: TASK_TYPES, required: true },
    creatorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    mentorId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    assignedToId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    memberIds: { type: [Schema.Types.ObjectId], ref: 'User', default: [] },
    deadline: { type: Date, required: true },
    status: { type: String, enum: TASK_STATUSES, default: 'todo' },
    reminderSentAt: { type: Date, default: null },
    attachments: { type: [AttachmentSchema], default: [] },
    allowSharing: { type: Boolean, default: true },
  },
  { timestamps: true }
);

TaskSchema.index({ creatorId: 1, deadline: 1 });
TaskSchema.index({ mentorId: 1, type: 1 });
TaskSchema.index({ assignedToId: 1, type: 1 });
TaskSchema.index({ deadline: 1 });
// Fayl hələ istifadədədirmi (silmə, gündəlik təmizlik): bütün kolleksiyanı skan etməsin
TaskSchema.index({ 'attachments.publicId': 1 });

export default mongoose.model<ITask>('Task', TaskSchema);

/** Qrup tapşırığı bu mentiyə aiddirmi (boş siyahı = bütün qrup) */
export const groupIncludes = (task: { memberIds?: mongoose.Types.ObjectId[] | null }, menteeId: unknown): boolean =>
  !task.memberIds?.length || task.memberIds.some((id) => String(id) === String(menteeId));

/** Mongo filtri: bütün qrupa aid olan və ya menti seçilmişlər arasında olan qrup tapşırıqları */
export const groupMemberFilter = (menteeId: unknown) => ({
  $or: [{ 'memberIds.0': { $exists: false } }, { memberIds: menteeId }],
});
