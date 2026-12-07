import mongoose, { Schema, HydratedDocument } from 'mongoose';

export type Role = 'mentor' | 'mentee';
/** Mentinin mentorla əlaqəsi: none → (kod daxil edir) → pending → (mentor təsdiqləyir) → approved */
export type MentorLinkStatus = 'none' | 'pending' | 'approved';

export interface IUser {
  fullName: string;
  email: string;
  passwordHash: string;
  role: Role;
  // Yalnız menti üçün
  mentorId: mongoose.Types.ObjectId | null;
  mentorLinkStatus: MentorLinkStatus;
  // Yalnız mentor üçün: mentilərin qoşulma kodu
  inviteCode?: string;
  // Şifrə bərpasından sonra ilk girişdə şifrəni dəyişmək məcburidir
  mustChangePassword: boolean;
  // Artırıldıqda köhnə tokenlər etibarsız olur (şifrə dəyişikliyi və s.)
  tokenVersion: number;
  // Mentorun verdiyi birdəfəlik şifrə sıfırlama kodu (hash), müddəti və səhv cəhdlər
  resetCodeHash: string | null;
  resetCodeExpiresAt: Date | null;
  resetCodeAttempts: number;
  // Koordinator hesabı bağlayıbsa (təqaüd bitib, mentor ayrılıb): giriş qadağandır, tarixçə qalır
  deactivatedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export type UserDoc = HydratedDocument<IUser>;

const UserSchema = new Schema<IUser>(
  {
    fullName: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['mentor', 'mentee'], required: true },
    mentorId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    mentorLinkStatus: { type: String, enum: ['none', 'pending', 'approved'], default: 'none' },
    inviteCode: { type: String, unique: true, sparse: true, uppercase: true, trim: true },
    mustChangePassword: { type: Boolean, default: false },
    tokenVersion: { type: Number, default: 0 },
    deactivatedAt: { type: Date, default: null },
    resetCodeHash: { type: String, default: null },
    resetCodeExpiresAt: { type: Date, default: null },
    resetCodeAttempts: { type: Number, default: 0 },
  },
  { timestamps: true }
);

UserSchema.index({ mentorId: 1, mentorLinkStatus: 1 });

const User = mongoose.model<IUser>('User', UserSchema);
export default User;

/** Mentinin hazırda təsdiqlənmiş mentorunun ID-si (yoxdursa null) */
export const approvedMentorId = (user: UserDoc): string | null =>
  user.role === 'mentee' && user.mentorLinkStatus === 'approved' && user.mentorId
    ? user.mentorId.toString()
    : null;

/** Mentorun təsdiqlənmiş mentiləri */
export const findApprovedMentees = (mentorId: string | mongoose.Types.ObjectId) =>
  User.find({ role: 'mentee', mentorId, mentorLinkStatus: 'approved' })
    .select('fullName email')
    .sort({ fullName: 1 });
