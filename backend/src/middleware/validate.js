import { ApiError } from '../utils/apiError.js';

export const validate = (schemas = {}) => (req, _res, next) => {
  try {
    if (schemas.params) {
      req.params = schemas.params.parse(req.params);
    }
    if (schemas.query) {
      req.query = schemas.query.parse(req.query);
    }
    if (schemas.body) {
      req.body = schemas.body.parse(req.body);
    }
    return next();
  } catch (err) {
    if (err.issues) {
      const details = err.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message,
      }));
      return next(
        new ApiError(400, 'VALIDATION_ERROR', details[0]?.message || 'Invalid request input.', details)
      );
    }
    return next(err);
  }
};
