import { Decision } from '../models/Decision.js';

// Allowed manual status transitions. "superseded" is only reachable via the supersede endpoint.
export const TRANSITIONS = {
  proposed: ['accepted', 'rejected'],
  accepted: ['deprecated'],
  rejected: ['proposed'],
  deprecated: [],
  superseded: [],
};

// Once a decision leaves "proposed" its substance is frozen (like real ADRs).
export const LOCKED_FIELDS = ['title', 'context', 'options', 'outcome', 'rationale', 'author'];

export const canTransition = (from, to) => TRANSITIONS[from]?.includes(to) ?? false;

// Making `oldDecision` superseded by `newId` is a cycle if `newId` already sits
// somewhere in oldDecision's chain of predecessors.
export async function wouldCreateCycle(oldDecision, newId) {
  const seen = new Set();
  let current = oldDecision;
  while (current) {
    const id = String(current._id);
    if (id === String(newId) || seen.has(id)) return true;
    seen.add(id);
    current = current.supersedes ? await Decision.findById(current.supersedes) : null;
  }
  return false;
}

export const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
