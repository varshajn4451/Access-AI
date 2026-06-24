import { Request, Response, NextFunction } from 'express';

export const errorHandler = (err: any, req: Request, res: Response, next: NextFunction) => {
  const status = err.status || err.statusCode || 500;
  const code = err.code || 'INTERNAL_SERVER_ERROR';
  const message = err.message || 'An unexpected error occurred';

  if (status === 500) {
    console.error(`[500 ERROR] Route: ${req.method} ${req.path}`, {
      userId: (req as any).user?.id || 'anonymous',
      timestamp: new Date().toISOString(),
      error: err.stack || err,
    });
    return res.status(500).json({
      error: 'An unexpected error occurred. Please try again later.',
      code: 'INTERNAL_SERVER_ERROR',
      status: 500,
    });
  }

  return res.status(status).json({
    error: message,
    code,
    status,
  });
};
