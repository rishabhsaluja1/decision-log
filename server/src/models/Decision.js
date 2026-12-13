import mongoose from 'mongoose';

export const STATUSES = ['proposed', 'accepted', 'rejected', 'deprecated', 'superseded'];

// Counter collection gives atomic, race-free sequential ADR numbers.
const counterSchema = new mongoose.Schema({ _id: String, seq: { type: Number, default: 0 } });
const Counter = mongoose.models.Counter || mongoose.model('Counter', counterSchema);

export async function nextNumber() {
  const counter = await Counter.findOneAndUpdate(
    { _id: 'decision' },
    { $inc: { seq: 1 } },
    { new: true, upsert: true }
  );
  return counter.seq;
}

const optionSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    pros: [{ type: String, trim: true, maxlength: 300 }],
    cons: [{ type: String, trim: true, maxlength: 300 }],
  },
  { _id: false }
);

const decisionSchema = new mongoose.Schema(
  {
    number: { type: Number, required: true, unique: true },
    title: { type: String, required: true, trim: true, minlength: 3, maxlength: 150 },
    context: { type: String, required: true, trim: true, maxlength: 5000 },
    options: { type: [optionSchema], validate: [(v) => v.length >= 2, 'At least two options are required'] },
    outcome: { type: String, trim: true, default: '', maxlength: 3000 },
    rationale: { type: String, trim: true, default: '', maxlength: 3000 },
    status: { type: String, enum: STATUSES, default: 'proposed', index: true },
    author: { type: String, required: true, trim: true, maxlength: 80 },
    tags: { type: [String], index: true },
    supersedes: { type: mongoose.Schema.Types.ObjectId, ref: 'Decision', default: null },
    supersededBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Decision', default: null },
    related: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Decision' }],
    decidedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export const Decision = mongoose.models.Decision || mongoose.model('Decision', decisionSchema);
