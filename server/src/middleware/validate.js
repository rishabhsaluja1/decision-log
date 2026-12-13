import mongoose from 'mongoose';
import { AppError } from '../utils/AppError.js';

// Parses req[source] with a Zod schema and stores the cleaned result on req.valid.
export const validate = (schema, source = 'body') => (req, res, next) => {
  try {
    req.valid = { ...req.valid, [source]: schema.parse(req[source]) };
    next();
  } catch (err) {
    next(err);
  }
};

export function validateId(req, res, next) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return next(new AppError(400, 'Invalid decision id'));
  }
  next();
}
