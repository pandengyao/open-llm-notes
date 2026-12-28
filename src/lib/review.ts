import { createHash } from 'node:crypto';

export interface Approval {
  reviewer: string;
  date: string;
  sha256: string;
  verified?: boolean;
}
export type Reviews = Record<string, Approval>;
export function revision(text: string) {
  return createHash('sha256').update(text).digest('hex');
}
// A digest prevents a stale approval following an edited manuscript. It is not an identity check.
export function reviewed(key: string, state: unknown, text: string, ledger: Reviews) {
  if (state === 'draft' || state === 'review') return false;
  if (state !== 'published') throw new Error(`Invalid manuscript state for ${key}`);
  const approval = ledger[key];
  if (
    !approval?.reviewer?.trim() ||
    !/^\d{4}-\d{2}-\d{2}$/.test(approval.date) ||
    approval.sha256 !== revision(text)
  )
    throw new Error(`Missing or stale human review for ${key}`);
  return true;
}
