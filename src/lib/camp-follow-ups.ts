/**
 * ROPs Camp follow-up calls.
 *
 * In the last week before camp the team phones every registered camper (or
 * their guardian) to find out whether they are actually coming, where their
 * payment stands, and whether they need anything. Each call is logged as its
 * own record in `campFollowUpCalls`, so the history of "no answer, no answer,
 * reached on the third try" is kept. A summary of the latest known answers is
 * copied onto the registration (`followUp`) so the lists can show it without
 * reading every call, and the Chairperson reviews that summary to decide.
 *
 * Shared by the API routes (server) and the follow-up page (client) — no
 * server-only imports here.
 */

/** Feature key for the people making the calls. */
export const FOLLOW_UP_FEATURE_CALL = "camp_follow_up_calls";

export const FOLLOW_UP_PAGE_LINK = "/manage/rops-camp/follow-up";

/** How the call went. Only REACHED carries answers. */
export type FollowUpOutcome =
  | "REACHED"
  | "NO_ANSWER"
  | "SWITCHED_OFF"
  | "WRONG_NUMBER"
  | "CALL_BACK";

/** Whether the camper is coming, as told to the caller. */
export type FollowUpAttendance = "COMING" | "NOT_COMING" | "UNSURE";

/** What the family said about payment (the app's own record is separate). */
export type FollowUpPayment = "PAID_FULL" | "PAID_PART" | "NOT_PAID";

export const FOLLOW_UP_OUTCOMES: FollowUpOutcome[] = [
  "REACHED",
  "NO_ANSWER",
  "SWITCHED_OFF",
  "CALL_BACK",
  "WRONG_NUMBER",
];
export const FOLLOW_UP_ATTENDANCE: FollowUpAttendance[] = [
  "COMING",
  "NOT_COMING",
  "UNSURE",
];
export const FOLLOW_UP_PAYMENTS: FollowUpPayment[] = [
  "PAID_FULL",
  "PAID_PART",
  "NOT_PAID",
];

export const OUTCOME_LABELS: Record<FollowUpOutcome, string> = {
  REACHED: "Spoke to them",
  NO_ANSWER: "No answer",
  SWITCHED_OFF: "Phone off / unreachable",
  CALL_BACK: "Asked to call back",
  WRONG_NUMBER: "Wrong number",
};

export const ATTENDANCE_LABELS: Record<FollowUpAttendance, string> = {
  COMING: "Coming",
  NOT_COMING: "Not coming",
  UNSURE: "Not sure yet",
};

export const PAYMENT_LABELS: Record<FollowUpPayment, string> = {
  PAID_FULL: "Says paid in full",
  PAID_PART: "Says paid part",
  NOT_PAID: "Not paid yet",
};

/** One logged call, as the API returns it. */
export interface FollowUpCall {
  id: string;
  campId: string;
  registrationId: string;
  callerUid: string;
  callerName: string;
  outcome: FollowUpOutcome;
  attendance: FollowUpAttendance | null;
  payment: FollowUpPayment | null;
  /** What they say they've paid so far (partial payments). */
  amountPaid: number | null;
  /** YYYY-MM-DD they promised to pay by. */
  expectedPaymentDate: string | null;
  /** Anything they need from the camp (transport, a sponsor, a list...). */
  needs: string | null;
  /** The conversation, in the caller's words. */
  notes: string | null;
  /** Caller wants the Chairperson to look at this one. */
  flagged: boolean;
  createdAt: string;
}

/**
 * The summary stored on the registration under `followUp`. The call-derived
 * part is recomputed from the call log after every write; assignment and
 * review are set by the camp admins.
 */
export interface FollowUpSummary {
  assignedToUid: string | null;
  assignedToName: string | null;
  assignedAt: string | null;
  assignedByName: string | null;

  callCount: number;
  lastCallAt: string | null;
  lastCallByName: string | null;
  lastOutcome: FollowUpOutcome | null;
  /** Latest answer from a call where they were reached. */
  attendance: FollowUpAttendance | null;
  payment: FollowUpPayment | null;
  amountPaid: number | null;
  expectedPaymentDate: string | null;
  needs: string | null;
  lastNotes: string | null;
  /** The latest call that reached them was flagged. */
  flagged: boolean;

  /** True once an admin has reviewed the latest information. */
  reviewed: boolean;
  reviewedByName: string | null;
  reviewedAt: string | null;
  /** The decision / next step the admin noted. */
  reviewNote: string | null;
}

export const EMPTY_FOLLOW_UP: FollowUpSummary = {
  assignedToUid: null,
  assignedToName: null,
  assignedAt: null,
  assignedByName: null,
  callCount: 0,
  lastCallAt: null,
  lastCallByName: null,
  lastOutcome: null,
  attendance: null,
  payment: null,
  amountPaid: null,
  expectedPaymentDate: null,
  needs: null,
  lastNotes: null,
  flagged: false,
  reviewed: false,
  reviewedByName: null,
  reviewedAt: null,
  reviewNote: null,
};

/** The call-derived fields of the summary. */
export type FollowUpCallFields = Pick<
  FollowUpSummary,
  | "callCount"
  | "lastCallAt"
  | "lastCallByName"
  | "lastOutcome"
  | "attendance"
  | "payment"
  | "amountPaid"
  | "expectedPaymentDate"
  | "needs"
  | "lastNotes"
  | "flagged"
>;

/**
 * Derive the summary from the full call log. The newest call sets "last
 * call"; the answers come from the newest call that actually reached them, so
 * a later unanswered call never wipes out a confirmation.
 */
export function deriveCallFields(calls: FollowUpCall[]): FollowUpCallFields {
  const sorted = [...calls].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const last = sorted[0];
  const reached = sorted.filter((c) => c.outcome === "REACHED");
  // Each answer comes from the newest reached call that recorded it, so a
  // quick second call about payment alone doesn't blank out the attendance.
  const withAttendance = reached.find((c) => c.attendance !== null);
  const withPayment = reached.find((c) => c.payment !== null);
  const withNeeds = reached.find((c) => c.needs !== null);
  return {
    callCount: sorted.length,
    lastCallAt: last?.createdAt ?? null,
    lastCallByName: last?.callerName ?? null,
    lastOutcome: last?.outcome ?? null,
    attendance: withAttendance?.attendance ?? null,
    payment: withPayment?.payment ?? null,
    amountPaid: withPayment?.amountPaid ?? null,
    expectedPaymentDate: withPayment?.expectedPaymentDate ?? null,
    needs: withNeeds?.needs ?? null,
    lastNotes: sorted.find((c) => c.notes !== null)?.notes ?? null,
    flagged: Boolean(last?.flagged || reached[0]?.flagged),
  };
}

/** Buckets the follow-up page filters and counts by. */
export type FollowUpBucket =
  | "NOT_CALLED"
  | "UNREACHED"
  | "COMING"
  | "NOT_COMING"
  | "UNSURE";

export function followUpBucket(f: FollowUpSummary): FollowUpBucket {
  if (f.callCount === 0) return "NOT_CALLED";
  if (f.attendance === "COMING") return "COMING";
  if (f.attendance === "NOT_COMING") return "NOT_COMING";
  if (f.attendance === "UNSURE") return "UNSURE";
  return "UNREACHED";
}

/** Something the Chairperson should look at that hasn't been reviewed yet. */
export function needsReview(f: FollowUpSummary): boolean {
  return f.callCount > 0 && !f.reviewed;
}

// ─── Serialization (Firestore → JSON) ───────────────────────────────────────

/** Firestore Timestamp, Date or ISO string → ISO string. */
function isoOrNull(value: unknown): string | null {
  if (!value) return null;
  if (typeof value === "string") return value;
  if (value instanceof Date) return value.toISOString();
  const maybe = value as { toDate?: () => Date };
  if (typeof maybe.toDate === "function") return maybe.toDate().toISOString();
  return null;
}

function str(value: unknown): string | null {
  return typeof value === "string" && value ? value : null;
}

function num(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[]): T | null {
  return typeof value === "string" && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : null;
}

/** The `followUp` map on a registration document, in its JSON shape. */
export function serializeFollowUpSummary(raw: unknown): FollowUpSummary {
  if (!raw || typeof raw !== "object") return { ...EMPTY_FOLLOW_UP };
  const d = raw as Record<string, unknown>;
  return {
    assignedToUid: str(d.assignedToUid),
    assignedToName: str(d.assignedToName),
    assignedAt: isoOrNull(d.assignedAt),
    assignedByName: str(d.assignedByName),
    callCount: num(d.callCount) ?? 0,
    lastCallAt: isoOrNull(d.lastCallAt),
    lastCallByName: str(d.lastCallByName),
    lastOutcome: oneOf(d.lastOutcome, FOLLOW_UP_OUTCOMES),
    attendance: oneOf(d.attendance, FOLLOW_UP_ATTENDANCE),
    payment: oneOf(d.payment, FOLLOW_UP_PAYMENTS),
    amountPaid: num(d.amountPaid),
    expectedPaymentDate: str(d.expectedPaymentDate),
    needs: str(d.needs),
    lastNotes: str(d.lastNotes),
    flagged: d.flagged === true,
    reviewed: d.reviewed === true,
    reviewedByName: str(d.reviewedByName),
    reviewedAt: isoOrNull(d.reviewedAt),
    reviewNote: str(d.reviewNote),
  };
}

/** A `campFollowUpCalls` document, in its JSON shape. */
export function serializeFollowUpCall(
  id: string,
  d: Record<string, unknown>
): FollowUpCall {
  return {
    id,
    campId: str(d.campId) ?? "",
    registrationId: str(d.registrationId) ?? "",
    callerUid: str(d.callerUid) ?? "",
    callerName: str(d.callerName) ?? "Unknown",
    outcome: oneOf(d.outcome, FOLLOW_UP_OUTCOMES) ?? "NO_ANSWER",
    attendance: oneOf(d.attendance, FOLLOW_UP_ATTENDANCE),
    payment: oneOf(d.payment, FOLLOW_UP_PAYMENTS),
    amountPaid: num(d.amountPaid),
    expectedPaymentDate: str(d.expectedPaymentDate),
    needs: str(d.needs),
    notes: str(d.notes),
    flagged: d.flagged === true,
    createdAt: isoOrNull(d.createdAt) ?? new Date(0).toISOString(),
  };
}
