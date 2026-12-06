// Small helpers for consistent HTTP responses and async error handling.

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// Wraps an async route handler so thrown errors reach the error middleware.
export const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

export function errorHandler(err, _req, res, _next) {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message });
  }
  if (err?.name === 'ZodError') {
    return res.status(400).json({ error: 'Validation failed', details: err.issues });
  }
  // Prisma "record not found" on update/delete
  if (err?.code === 'P2025') {
    return res.status(404).json({ error: 'Resource not found' });
  }
  // Unique constraint
  if (err?.code === 'P2002') {
    return res.status(409).json({ error: 'Resource already exists' });
  }
  // eslint-disable-next-line no-console
  console.error(err);
  return res.status(500).json({ error: 'Internal server error' });
}
