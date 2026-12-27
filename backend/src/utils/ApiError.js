class ApiError extends Error {
  constructor(statusCode, message, options = {}) {
    super(message || 'Something went wrong. Please try again.');
    this.name = 'ApiError';
    this.statusCode = Number.isInteger(statusCode) ? statusCode : 500;
    this.success = false;
    this.isOperational = true;

    const { errors, code } = options;
    if (Array.isArray(errors) && errors.length > 0) this.errors = errors;
    if (code) this.code = code;

    Error.captureStackTrace?.(this, this.constructor);
  }

  static badRequest(message = 'Bad request.', errors) {
    return new ApiError(400, message, { errors });
  }

  static unauthorized(message = 'Authentication required.', errors) {
    return new ApiError(401, message, { errors });
  }

  static forbidden(message = 'You do not have permission to perform this action.', errors) {
    return new ApiError(403, message, { errors });
  }

  static notFound(message = 'The requested resource was not found.', errors) {
    return new ApiError(404, message, { errors });
  }

  static conflict(message = 'The request conflicts with an existing resource.', errors) {
    return new ApiError(409, message, { errors });
  }

  static unprocessable(message = 'Validation failed.', errors) {
    return new ApiError(422, message, { errors });
  }

  static tooManyRequests(message = 'Too many requests. Please try again later.', errors) {
    return new ApiError(429, message, { errors });
  }

  static internal(message = 'Something went wrong. Please try again.', errors) {
    return new ApiError(500, message, { errors });
  }

  static badGateway(message = 'Upstream service error. Please try again.', errors) {
    return new ApiError(502, message, { errors });
  }

  static serviceUnavailable(message = 'Service temporarily unavailable. Please try again shortly.', errors) {
    return new ApiError(503, message, { errors });
  }
}

export default ApiError;
