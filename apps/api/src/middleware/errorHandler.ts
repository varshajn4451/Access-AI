import { Request, Response, NextFunction } from 'express';

export const errorHandler = (err: any, req: Request, res: Response, next: NextFunction) => {
  let status = err.status || err.statusCode || 500;
  let code = err.code || 'INTERNAL_SERVER_ERROR';
  let message = err.message || 'An unexpected error occurred';

  // Handle specific Prisma database errors
  if (err.name === 'PrismaClientKnownRequestError') {
    if (err.code === 'P2002') {
      status = 409;
      code = 'UNIQUE_CONSTRAINT_FAILED';
      message = 'A record with this value already exists.';
    } else if (err.code === 'P2025') {
      status = 404;
      code = 'NOT_FOUND';
      message = 'Record not found.';
    }
  }

  const isProduction = process.env.NODE_ENV === 'production';

  // Comprehensive error payload for debugging
  const logPayload = {
    level: 'error',
    message: err.message,
    code,
    status,
    method: req.method,
    path: req.path,
    url: req.originalUrl,
    ip: req.ip,
    userAgent: req.get('user-agent'),
    userId: (req as any).user?.id || 'anonymous',
    timestamp: new Date().toISOString(),
    stack: err.stack,
  };

  if (isProduction) {
    // Strict, single-line JSON Log for CloudWatch/Datadog
    console.error(JSON.stringify(logPayload));
  } else {
    // Pretty-printed output for easy local debugging
    console.error(`\n❌ [API ERROR] ${status} ${code}`);
    console.error(JSON.stringify(logPayload, null, 2));
  }

  if (status === 500) {
    return res.status(500).json({
      error: isProduction ? 'An unexpected error occurred. Please try again later.' : message,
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
