import type { ErrorRequestHandler, RequestHandler } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string
  ) {
    super(message);
  }
}

/** Sorğu məlumatını sxemə görə yoxlayır; uyğun deyilsə 400 qaytarır. */
export const parse = <T extends z.ZodType>(schema: T, data: unknown): z.infer<T> => {
  const result = schema.safeParse(data);
  if (!result.success) {
    throw new HttpError(400, result.error.issues[0]?.message || 'Göndərilən məlumat yanlışdır');
  }
  return result.data;
};

export const objectId = z
  .string({ message: 'ID yanlışdır' })
  .refine((v) => mongoose.isValidObjectId(v), { message: 'ID yanlışdır' });

export const notFoundHandler: RequestHandler = (_req, res) => {
  res.status(404).json({ message: 'Ünvan tapılmadı' });
};

export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  if (err instanceof HttpError) {
    res.status(err.status).json({ message: err.message, ...(err.code ? { code: err.code } : {}) });
    return;
  }

  // JSON parse xətası, çox böyük sorğu və s.
  const bodyErrType = (err as { type?: string })?.type;
  if (bodyErrType === 'entity.parse.failed') {
    res.status(400).json({ message: 'Sorğunun JSON formatı yanlışdır' });
    return;
  }
  if (bodyErrType === 'entity.too.large') {
    res.status(413).json({ message: 'Sorğu həddindən artıq böyükdür' });
    return;
  }

  if (err instanceof mongoose.Error.CastError || err instanceof mongoose.Error.ValidationError) {
    res.status(400).json({ message: 'Göndərilən məlumat yanlışdır' });
    return;
  }

  if ((err as { code?: number })?.code === 11000) {
    res.status(409).json({ message: 'Bu məlumat artıq mövcuddur' });
    return;
  }

  // Daxili detallar istifadəçiyə göstərilmir, yalnız server loguna yazılır
  console.error('[server error]', req.method, req.originalUrl, err);
  res.status(500).json({ message: 'Serverdə gözlənilməz xəta baş verdi' });
};
