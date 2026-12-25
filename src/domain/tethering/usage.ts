import type { SessionSummary } from './session';

/** Lifetime totals kept on the device (no account, nothing leaves the phone). */
export type UsageTotals = {
  sessions: number;
  bytesUp: number;
  bytesDown: number;
  sharedMs: number;
  /** `endedAt` of the last recorded session, so a summary is never counted twice. */
  lastEndedAt: number;
};

export const EMPTY_USAGE: UsageTotals = { sessions: 0, bytesUp: 0, bytesDown: 0, sharedMs: 0, lastEndedAt: 0 };

export const recordSession = (usage: UsageTotals, summary: SessionSummary): UsageTotals =>
  summary.endedAt <= usage.lastEndedAt
    ? usage
    : {
        sessions: usage.sessions + 1,
        bytesUp: usage.bytesUp + summary.bytesUp,
        bytesDown: usage.bytesDown + summary.bytesDown,
        sharedMs: usage.sharedMs + Math.max(0, summary.endedAt - summary.startedAt),
        lastEndedAt: summary.endedAt,
      };
