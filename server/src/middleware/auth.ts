import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import User, { type Role, type UserDoc } from '../models/User';
import { HttpError } from '../utils/http';

export interface AuthRequest extends Request {
  user?: UserDoc;
}

interface TokenPayload {
  sub: string;
  tv: number;
}

export const signToken = (user: UserDoc): string =>
  jwt.sign({ tv: user.tokenVersion }, env.jwtSecret, {
    subject: user._id.toString(),
    expiresIn: env.jwtExpiresIn,
    algorithm: 'HS256',
  });

/**
 * Tokeni yoxlayır və istifadəçini HƏR sorğuda bazadan oxuyur.
 * Beləliklə rol, mentor əlaqəsi və şifrə dəyişikliyi dərhal qüvvəyə minir.
 */
export const protect = async (req: AuthRequest, _res: Response, next: NextFunction): Promise<void> => {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    throw new HttpError(401, 'Giriş tələb olunur');
  }

  let payload: TokenPayload;
  try {
    payload = jwt.verify(header.slice(7), env.jwtSecret, { algorithms: ['HS256'] }) as TokenPayload;
  } catch {
    throw new HttpError(401, 'Sessiyanın vaxtı bitib, yenidən daxil olun');
  }

  const user = await User.findById(payload.sub);
  if (!user || user.tokenVersion !== payload.tv) {
    throw new HttpError(401, 'Sessiyanın vaxtı bitib, yenidən daxil olun');
  }

  req.user = user;
  next();
};

/** Müvəqqəti şifrə ilə daxil olan istifadəçi əvvəlcə şifrəsini dəyişməlidir */
export const requirePasswordChanged = (req: AuthRequest, _res: Response, next: NextFunction): void => {
  if (req.user?.mustChangePassword) {
    throw new HttpError(403, 'Davam etmək üçün şifrənizi dəyişin', 'PASSWORD_CHANGE_REQUIRED');
  }
  next();
};

export const requireRole =
  (role: Role) =>
  (req: AuthRequest, _res: Response, next: NextFunction): void => {
    if (req.user?.role !== role) {
      throw new HttpError(403, 'Bu əməliyyat üçün icazəniz yoxdur');
    }
    next();
  };

/** protect-dən sonra istifadə olunur */
export const currentUser = (req: AuthRequest): UserDoc => {
  if (!req.user) throw new HttpError(401, 'Giriş tələb olunur');
  return req.user;
};
