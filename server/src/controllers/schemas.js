import { z } from 'zod';
import { STATUSES } from '../models/Decision.js';

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');
const line = (max) => z.string().trim().min(1).max(max);

const option = z.object({
  title: line(120),
  pros: z.array(line(300)).default([]),
  cons: z.array(line(300)).default([]),
});

export const createSchema = z.object({
  title: z.string().trim().min(3, 'Title must be at least 3 characters').max(150),
  context: z.string().trim().min(10, 'Context must be at least 10 characters').max(5000),
  options: z.array(option).min(2, 'Add at least two options').max(8),
  outcome: z.string().trim().max(3000).default(''),
  rationale: z.string().trim().max(3000).default(''),
  author: z.string().trim().min(1, 'Author is required').max(80),
  tags: z.array(z.string().trim().toLowerCase().min(1).max(30)).max(10).default([]),
  related: z.array(objectId).max(20).default([]),
});

// .partial() would keep the .default() values and silently overwrite fields on PATCH,
// so build the update schema from the optional (default-free) versions instead.
export const updateSchema = z
  .object(Object.fromEntries(Object.entries(createSchema.shape).map(([k, v]) => [k, (v._def.innerType ?? v).optional()])))
  .refine((v) => Object.keys(v).length > 0, { message: 'Provide at least one field to update' });

export const statusSchema = z.object({
  status: z.enum(STATUSES.filter((s) => s !== 'superseded')),
  outcome: z.string().trim().max(3000).optional(),
});

export const supersedeSchema = z.object({ by: objectId });

export const listQuerySchema = z.object({
  status: z.enum(STATUSES).optional(),
  tag: z.string().trim().toLowerCase().optional(),
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
});
