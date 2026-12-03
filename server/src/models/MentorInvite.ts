import mongoose, { Schema } from 'mongoose';

/**
 * Mentor qeydiyyatı üçün birdəfəlik, vaxtı keçən dəvət kodu.
 * Kodun özü saxlanılmır, yalnız SHA-256 hash-i saxlanılır.
 * Kodlar `npm run mentor-invite` əmri ilə yaradılır.
 */
export interface IMentorInvite {
  codeHash: string;
  label: string;
  expiresAt: Date;
  usedAt: Date | null;
  usedBy: mongoose.Types.ObjectId | null;
  createdAt: Date;
}

const MentorInviteSchema = new Schema<IMentorInvite>(
  {
    codeHash: { type: String, required: true, unique: true },
    label: { type: String, required: true, trim: true },
    expiresAt: { type: Date, required: true },
    usedAt: { type: Date, default: null },
    usedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

export default mongoose.model<IMentorInvite>('MentorInvite', MentorInviteSchema);
