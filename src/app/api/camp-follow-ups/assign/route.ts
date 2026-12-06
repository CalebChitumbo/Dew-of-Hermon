import { NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import { getEligibleCallers, getFollowUpCaller } from "../_shared";

export const dynamic = "force-dynamic";

const MAX_ASSIGNMENTS = 450; // stays under Firestore's 500-writes-per-batch cap

/**
 * POST /api/camp-follow-ups/assign — hand campers to callers.
 *
 * Body: { assignments: [{ registrationId, callerUid | null }] }. A null
 * callerUid takes the camper off everyone's list. The client works out the
 * split (e.g. "share the unassigned evenly"); the server only checks that
 * every named caller is actually allowed to make calls.
 */
export async function POST(request: Request) {
  try {
    const caller = await getFollowUpCaller();
    if (!caller) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }
    if (!caller.can.manage) {
      return NextResponse.json(
        { error: "Only camp admins can assign calls" },
        { status: 403 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const raw = Array.isArray(body.assignments) ? body.assignments : [];
    const assignments: { registrationId: string; callerUid: string | null }[] = [];
    for (const a of raw) {
      if (!a || typeof a.registrationId !== "string" || !a.registrationId) continue;
      const callerUid = typeof a.callerUid === "string" && a.callerUid ? a.callerUid : null;
      assignments.push({ registrationId: a.registrationId, callerUid });
    }
    if (assignments.length === 0) {
      return NextResponse.json({ error: "Nothing to assign" }, { status: 400 });
    }
    if (assignments.length > MAX_ASSIGNMENTS) {
      return NextResponse.json(
        { error: `Assign at most ${MAX_ASSIGNMENTS} campers at a time` },
        { status: 400 }
      );
    }

    const eligible = await getEligibleCallers();
    const names = new Map(eligible.map((c) => [c.id, c.name]));
    for (const a of assignments) {
      if (a.callerUid && !names.has(a.callerUid)) {
        return NextResponse.json(
          { error: "One of the chosen people isn't allowed to make camp calls" },
          { status: 400 }
        );
      }
    }

    const refs = assignments.map((a) =>
      adminDb.collection("campRegistrations").doc(a.registrationId)
    );
    const snaps = await adminDb.getAll(...refs);

    const now = new Date();
    const batch = adminDb.batch();
    let updated = 0;
    snaps.forEach((snap, i) => {
      if (!snap.exists) return;
      const { callerUid } = assignments[i];
      batch.update(snap.ref, {
        "followUp.assignedToUid": callerUid,
        "followUp.assignedToName": callerUid ? names.get(callerUid) ?? null : null,
        "followUp.assignedAt": callerUid ? now : null,
        "followUp.assignedByName": callerUid ? caller.name || caller.email || "Admin" : null,
        updatedAt: now,
      });
      updated += 1;
    });
    await batch.commit();

    return NextResponse.json({ success: true, updated });
  } catch (error) {
    console.error("Error assigning camp follow-up calls:", error);
    return NextResponse.json({ error: "Failed to assign calls" }, { status: 500 });
  }
}
