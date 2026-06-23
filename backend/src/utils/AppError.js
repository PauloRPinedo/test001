class AppError extends Error {
  constructor(message, statusCode = 500, code = null) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }

  static badRequest(message, code)   { return new AppError(message, 400, code); }
  static unauthorized(message, code) { return new AppError(message, 401, code); }
  static forbidden(message, code)    { return new AppError(message, 403, code); }
  static notFound(message, code)     { return new AppError(message, 404, code); }
  static conflict(message, code)     { return new AppError(message, 409, code); }
  static unprocessable(message, code){ return new AppError(message, 422, code); }
}

module.exports = AppError;
