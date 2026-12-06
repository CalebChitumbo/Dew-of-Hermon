import { adminDb } from "@/lib/firebase-admin";
import {
  getFeatureRecipients,
  serverCheckFeatureAccess,
} from "@/lib/feature-permissions-server";
import { getSessionCaller, type SessionCaller } from "@/lib/server-auth";
import {
  FOLLOW_UP_FEATURE_CALL,
  deriveCallFields,
  serializeFollowUpCall,
} from "@/lib/camp-follow-ups";

export const CALLS_COLLECTION = "campFollowUpCalls";

export interface FollowUpCaller extends SessionCaller {
  can: {
    /** Can log calls. */
    call: boolean;
    /** Camp admin: assigns callers, reviews answers, sees everything. */
    manage: boolean;
  };
}

/** Resolve the caller plus what they may do on the follow-up page. */
export async function getFollowUpCaller(): Promise<FollowUpCaller | null> {
  const caller = await getSessionCaller();
  if (!caller) return null;

  const check = (featureKey: string) =>
    serverCheckFeatureAccess(
      featureKey,
      caller.role,
      caller.departmentIds,
      caller.leadsDepartmentIds,
      { isRopsLeader: caller.isRopsLeader }
    );

  const [call, manage] = await Promise.all([
    check(FOLLOW_UP_FEATURE_CALL),
    check("manage_camp_registrations"),
  ]);

  // A camp admin can always make calls themselves.
  return { ...caller, can: { call: call || manage, manage } };
}

/**
 * Everyone who may be handed a list of campers to call: the people with the
 * calling permission plus the camp admins.
 */
export async function getEligibleCallers(): Promise<
  { id: string; name: string }[]
> {
  const [callers, admins] = await Promise.all([
    getFeatureRecipients(FOLLOW_UP_FEATURE_CALL),
    getFeatureRecipients("manage_camp_registrations"),
  ]);
  const byId = new Map<string, { id: string; name: string }>();
  for (const r of [...callers, ...admins]) {
    if (!byId.has(r.id)) byId.set(r.id, { id: r.id, name: r.name || r.email || "Unnamed" });
  }
  return Array.from(byId.values()).sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Rebuild the call-derived part of a registration's `followUp` summary from
 * its full call log. Any new information makes the camper "to review" again.
 * Assignment and the admin's review note are left as they are.
 */
export async function recomputeFollowUpSummary(
  registrationId: string,
  { markUnreviewed }: { markUnreviewed: boolean }
): Promise<void> {
  const snap = await adminDb
    .collection(CALLS_COLLECTION)
    .where("registrationId", "==", registrationId)
    .get();
  const calls = snap.docs.map((d) => serializeFollowUpCall(d.id, d.data()));
  const fields = deriveCallFields(calls);

  const updates: Record<string, unknown> = { updatedAt: new Date() };
  for (const [key, value] of Object.entries(fields)) {
    updates[`followUp.${key}`] =
      key === "lastCallAt" && typeof value === "string" ? new Date(value) : value;
  }
  if (markUnreviewed) {
    updates["followUp.reviewed"] = false;
  }

  try {
    await adminDb.collection("campRegistrations").doc(registrationId).update(updates);
  } catch (error) {
    // The registration may have been deleted since the call was logged; the
    // call log itself is still kept, there is just no summary to refresh.
    if ((error as { code?: number }).code === 5) return;
    throw error;
  }
}
