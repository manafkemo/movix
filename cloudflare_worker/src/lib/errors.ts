export class AppError extends Error {
  readonly statusCode: number;
  readonly errorName: string;

  constructor(statusCode: number, message: string, errorName = 'Error') {
    super(message);
    this.statusCode = statusCode;
    this.errorName = errorName;
  }
}

export function badRequest(message: string): AppError {
  return new AppError(400, message, 'Bad Request');
}

export function unauthorized(message: string): AppError {
  return new AppError(401, message, 'Unauthorized');
}

export function forbidden(message: string): AppError {
  return new AppError(403, message, 'Forbidden');
}

export function notFound(message: string): AppError {
  return new AppError(404, message, 'Not Found');
}

export function conflict(message: string): AppError {
  return new AppError(409, message, 'Conflict');
}

export function isUniqueConstraintError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const msg = String((err as { message?: string }).message ?? '');
  return msg.includes('UNIQUE constraint failed');
}
