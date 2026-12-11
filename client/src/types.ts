export type Role = 'mentor' | 'mentee';
export type TaskType = 'group' | 'private' | 'personal';
export type TaskStatus = 'todo' | 'in_progress' | 'submitted' | 'changes_requested' | 'done';
export type MentorLinkStatus = 'none' | 'pending' | 'approved';

export interface User {
  id: string;
  fullName: string;
  email: string;
  role: Role;
  mentorId: string | null;
  /** Yalnız menti üçün */
  mentorLinkStatus: MentorLinkStatus | null;
  mentorName: string | null;
  /** Yalnız mentor üçün: mentilərin qoşulma kodu */
  inviteCode: string | null;
  mustChangePassword: boolean;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export type HistoryAction = 'submitted' | 'withdrawn' | 'approved' | 'changes_requested';

export interface HistoryEntry {
  action: HistoryAction;
  note: string;
  by: string;
  at: string;
}

/** Bir mentinin mentor tapşırığı üzrə icrası */
export interface Progress {
  status: TaskStatus;
  submissionNote: string;
  submittedAt: string | null;
  mentorFeedback: string;
  reviewedAt: string | null;
  isLate: boolean;
  history: HistoryEntry[];
  comments: Comment[];
  /** Şərhləri sonuncu dəfə görmə vaxtı (yeni şərh sayı üçün) */
  mentorSeenAt?: string | null;
  menteeSeenAt?: string | null;
  /** Təhvilə əlavə edilmiş fayllar */
  attachments?: Attachment[];
  /** Menti işini qrup yoldaşlarına nümunə kimi açıb */
  shareWithGroup?: boolean;
  /** Mentor bu işi "Nümunə iş" seçib */
  featured?: boolean;
}

export type FileKind = 'image' | 'video' | 'raw';

/** Cloudinary-də saxlanan fayl; url/downloadUrl müddətli imzalı linklərdir */
export interface Attachment {
  publicId: string;
  kind: FileKind;
  name: string;
  size: number;
  format: string;
  url: string;
  downloadUrl: string;
}

/** Fayl tapşırığa/təhvilə bağlananda serverə göndərilən istinad */
export interface AttachmentRef {
  publicId: string;
  kind: FileKind;
  name: string;
}

export interface UploadConfig {
  enabled: boolean;
  maxFiles: number;
  limits: Record<FileKind, number>;
  /** uzantı → növ */
  extensions: Record<string, FileKind>;
}

export interface Comment {
  fromMentee: boolean;
  text: string;
  at: string;
}

export interface Person {
  _id: string;
  fullName: string;
  email: string;
}

export interface Assignee extends Progress {
  mentee: Person;
}

export interface TaskItem {
  _id: string;
  title: string;
  shortNote?: string;
  type: TaskType;
  creatorId: string;
  mentorId?: string | null;
  assignedToId?: string | Person | null;
  /** Qrup tapşırığı: boşdursa bütün qrupa, doludursa yalnız bu mentilərə */
  memberIds?: string[];
  /** Mentor materialları */
  attachments?: Attachment[];
  /** Qrup tapşırığı: mentilər təhvillərini qrupla paylaşa bilərmi */
  allowSharing?: boolean;
  deadline: string;
  /** Yalnız şəxsi tapşırıqlar üçün mənalıdır */
  status: TaskStatus;
  /** Menti görünüşü: öz icrası (şəxsi tapşırıqda yoxdur) */
  myProgress?: Progress;
  /** Mentor görünüşü: hər mentinin icrası (şəxsi tapşırıqda yoxdur) */
  assignees?: Assignee[];
}

/** Qrup yoldaşının paylaşdığı, mentorun təsdiqlədiyi iş (yalnız bu sahələr gəlir) */
export interface SharedSubmission {
  author: { id: string; fullName: string };
  submissionNote: string;
  submittedAt: string | null;
  featured: boolean;
  attachments: Attachment[];
}

export interface MenteeProgress {
  menteeId: string;
  fullName: string;
  email: string;
  doneTasks: number;
  totalTasks: number;
  awaitingReview: number;
  overdueTasks: number;
  /** Son tarixdən sonra təhvil verilmiş işlər */
  lateSubmissions: number;
  completionRate: number;
}

export interface MenteeSummary {
  id: string;
  fullName: string;
  email: string;
  since: string;
}

export interface MentorMentees {
  pending: MenteeSummary[];
  approved: MenteeSummary[];
}

export type NotificationType =
  | 'task_assigned'
  | 'deadline_changed'
  | 'deadline_soon'
  | 'task_submitted'
  | 'task_approved'
  | 'changes_requested'
  | 'join_request'
  | 'join_approved'
  | 'mentee_left'
  | 'join_rejected'
  | 'removed_from_group'
  | 'comment'
  | 'password_reset'
  | 'submission_featured';

export interface AppNotification {
  id: string;
  type: NotificationType;
  text: string;
  taskId: string | null;
  read: boolean;
  createdAt: string;
}

export interface NotificationList {
  unreadCount: number;
  items: AppNotification[];
}
