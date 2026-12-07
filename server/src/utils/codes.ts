import { createHash, randomInt } from 'node:crypto';
import User from '../models/User';

// Qarışdırıla bilən simvollar (0/O, 1/I) çıxarılıb
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const randomBlock = (length: number): string => {
  let out = '';
  for (let i = 0; i < length; i++) out += ALPHABET[randomInt(ALPHABET.length)];
  return out;
};

/** Məs: ELC-7KQ2-X9PA — kriptoqrafik təsadüfi, 32^8 ≈ 1 trilyon variant */
export const generateCode = (prefix: string): string =>
  `${prefix}-${randomBlock(4)}-${randomBlock(4)}`;

/** Mentor üçün unikal qrup kodu yaradır */
export const generateUniqueInviteCode = async (): Promise<string> => {
  for (let i = 0; i < 10; i++) {
    const code = generateCode('ELC');
    if (!(await User.exists({ inviteCode: code }))) return code;
  }
  throw new Error('Unikal qrup kodu yaradıla bilmədi');
};

export const normalizeCode = (code: string): string => code.trim().toUpperCase().replace(/\s+/g, '');

/** Mentor dəvət kodları bazada açıq yox, hash şəklində saxlanılır */
export const hashCode = (code: string): string =>
  createHash('sha256').update(normalizeCode(code)).digest('hex');

/** Mentorun mentiyə verdiyi şifrə sıfırlama kodu: 1 saat, bir dəfə, 5 səhv cəhddən sonra yanır */
export const RESET_CODE_TTL_MS = 60 * 60 * 1000;
export const RESET_CODE_MAX_ATTEMPTS = 5;

/** Müvəqqəti şifrə (şifrə bərpası üçün) */
export const generateTempPassword = (): string => `${randomBlock(4)}-${randomBlock(4)}-${randomBlock(4)}`;
