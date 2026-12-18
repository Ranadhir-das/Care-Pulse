class AppError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.statusCode = statusCode;
  }
}

const notFoundHandler = (req, res) => {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.originalUrl}` });
};

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({ error: err.message });
  }

  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Malformed JSON request body' });
  }

  // PostgreSQL error codes
  if (err.code === '23505') {
    return res.status(409).json({ error: 'A record with this unique value already exists' });
  }
  if (err.code === '23503') {
    return res.status(409).json({
      error: 'Cannot complete operation because this record is referenced by related records',
    });
  }
  if (err.code === '22P02' || err.code === '23502') {
    return res.status(400).json({ error: 'Invalid or missing input data' });
  }

  if (err.message === 'Origin not allowed by CORS') {
    return res.status(403).json({ error: 'Origin not allowed by CORS' });
  }

  console.error('Unhandled server error:', err.message);
  return res.status(500).json({ error: 'Internal server error' });
};

module.exports = { AppError, notFoundHandler, errorHandler };
