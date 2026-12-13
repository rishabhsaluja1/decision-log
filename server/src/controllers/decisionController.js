import { Decision, nextNumber } from '../models/Decision.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { LOCKED_FIELDS, canTransition, wouldCreateCycle, escapeRegex } from '../services/decisionRules.js';

const SUMMARY = 'number title status';

async function findOr404(id) {
  const decision = await Decision.findById(id);
  if (!decision) throw new AppError(404, 'Decision not found');
  return decision;
}

async function assertRelatedExist(ids = [], selfId = null) {
  if (selfId && ids.some((i) => String(i) === String(selfId))) {
    throw new AppError(400, 'A decision cannot be related to itself');
  }
  const unique = [...new Set(ids)];
  if (unique.length && (await Decision.countDocuments({ _id: { $in: unique } })) !== unique.length) {
    throw new AppError(400, 'One or more related decisions do not exist');
  }
}

export const list = asyncHandler(async (req, res) => {
  const { status, tag, q, page, limit } = req.valid.query;
  const filter = {};
  if (status) filter.status = status;
  if (tag) filter.tags = tag;
  if (q) {
    const rx = new RegExp(escapeRegex(q), 'i');
    filter.$or = [{ title: rx }, { context: rx }, { outcome: rx }];
  }
  const [items, total] = await Promise.all([
    Decision.find(filter).sort({ number: -1 }).skip((page - 1) * limit).limit(limit).select('-options').lean(),
    Decision.countDocuments(filter),
  ]);
  res.json({ items, total, page, pages: Math.ceil(total / limit) || 1 });
});

export const create = asyncHandler(async (req, res) => {
  const data = req.valid.body;
  await assertRelatedExist(data.related);
  const decision = await Decision.create({ ...data, number: await nextNumber(), status: 'proposed' });
  res.status(201).json(decision);
});

export const getOne = asyncHandler(async (req, res) => {
  const decision = await Decision.findById(req.params.id)
    .populate('supersedes supersededBy related', SUMMARY)
    .lean();
  if (!decision) throw new AppError(404, 'Decision not found');
  decision.referencedBy = await Decision.find({ related: decision._id }).select(SUMMARY).lean();
  res.json(decision);
});

export const update = asyncHandler(async (req, res) => {
  const data = req.valid.body;
  const decision = await findOr404(req.params.id);

  if (decision.status !== 'proposed') {
    const locked = LOCKED_FIELDS.filter((f) => f in data);
    if (locked.length) {
      throw new AppError(409, `Cannot edit ${locked.join(', ')} once a decision is ${decision.status}`);
    }
  }
  if (data.related) await assertRelatedExist(data.related, decision._id);

  decision.set(data);
  await decision.save();
  res.json(decision);
});

export const changeStatus = asyncHandler(async (req, res) => {
  const { status, outcome } = req.valid.body;
  const decision = await findOr404(req.params.id);

  if (!canTransition(decision.status, status)) {
    throw new AppError(409, `Cannot move a ${decision.status} decision to ${status}`);
  }
  if (status === 'accepted') {
    const finalOutcome = outcome ?? decision.outcome;
    if (!finalOutcome) throw new AppError(400, 'An outcome is required to accept a decision');
    decision.outcome = finalOutcome;
    decision.decidedAt = new Date();
  } else if (status === 'rejected') {
    decision.decidedAt = new Date();
  } else if (status === 'proposed') {
    decision.decidedAt = null;
  }
  decision.status = status;
  await decision.save();
  res.json(decision);
});

export const supersede = asyncHandler(async (req, res) => {
  const old = await findOr404(req.params.id);
  const replacement = await findOr404(req.valid.body.by);

  if (String(old._id) === String(replacement._id)) throw new AppError(400, 'A decision cannot supersede itself');
  if (old.status !== 'accepted') throw new AppError(409, 'Only accepted decisions can be superseded');
  if (!['proposed', 'accepted'].includes(replacement.status)) {
    throw new AppError(409, 'The replacement must be proposed or accepted');
  }
  if (replacement.supersedes) throw new AppError(409, 'The replacement already supersedes another decision');
  if (await wouldCreateCycle(old, replacement._id)) throw new AppError(409, 'This would create a circular chain');

  old.status = 'superseded';
  old.supersededBy = replacement._id;
  replacement.supersedes = old._id;
  await old.save();
  await replacement.save();
  res.json({ superseded: old, replacement });
});

export const remove = asyncHandler(async (req, res) => {
  const decision = await findOr404(req.params.id);
  if (decision.supersedes || decision.supersededBy) {
    throw new AppError(409, 'Decisions in a supersede chain cannot be deleted');
  }
  await decision.deleteOne();
  await Decision.updateMany({ related: decision._id }, { $pull: { related: decision._id } });
  res.status(204).end();
});

export const timeline = asyncHandler(async (req, res) => {
  const items = await Decision.find()
    .sort({ createdAt: 1 })
    .select('number title status author tags createdAt decidedAt supersedes supersededBy')
    .lean();
  res.json(items);
});

export const stats = asyncHandler(async (req, res) => {
  const [byStatus, topTags, timing] = await Promise.all([
    Decision.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Decision.aggregate([
      { $unwind: '$tags' },
      { $group: { _id: '$tags', count: { $sum: 1 } } },
      { $sort: { count: -1, _id: 1 } },
      { $limit: 8 },
    ]),
    Decision.aggregate([
      { $match: { decidedAt: { $ne: null } } },
      { $group: { _id: null, avgMs: { $avg: { $subtract: ['$decidedAt', '$createdAt'] } } } },
    ]),
  ]);
  const counts = Object.fromEntries(byStatus.map((s) => [s._id, s.count]));
  res.json({
    total: byStatus.reduce((n, s) => n + s.count, 0),
    byStatus: counts,
    topTags: topTags.map((t) => ({ tag: t._id, count: t.count })),
    avgDaysToDecision: timing[0] ? Math.round((timing[0].avgMs / 86400000) * 10) / 10 : null,
  });
});
