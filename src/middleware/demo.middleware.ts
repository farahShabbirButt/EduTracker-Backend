import type { NextFunction, Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import { ApiError } from '../common/responses/index.js';
import { env } from '../lib/env.js';

// On the public demo, anything that could lock other visitors out or send an email is refused:
// changing the login, and the forgot and reset password routes.
export const blockInDemo = (_req: Request, res: Response, next: NextFunction): void => {
  if (!env.demoMode) {
    next();
    return;
  }
  const error = ApiError.format({ message: 'Not available in the demo', code: StatusCodes.FORBIDDEN });
  res.status(StatusCodes.FORBIDDEN).json(ApiError.sendResponse({ ...error, code: StatusCodes.FORBIDDEN }));
};
