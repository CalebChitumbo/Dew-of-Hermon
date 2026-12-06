import { NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import { getFollowUpCaller } from "../_shared";

export const dynamic = "force-dynamic";

/**
 * POST /api/camp-follow-ups/review — the Chairperson / camp admin marks a
 * camper's follow-up as reviewed and notes the decision or next step.
 *
 * Body: { registrationId, reviewed: boolean, note?: string }. A newly logged
 * call puts the camper back into "to review" automatically.
 */
export async function POST(request: Request) {
  try {
    const caller = await getFollowUpCaller();
    if (!caller) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }
    if (!caller.can.manage) {
      return NextResponse.json(
        { error: "Only camp admins can review follow-ups" },
        { status: 403 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const registrationId = typeof body.registrationId === "string" ? body.registrationId : "";
    if (!registrationId) {
      return NextResponse.json({ error: "Missing registration" }, { status: 400 });
    }
    const reviewed = body.reviewed !== false;
    const note =
      typeof body.note === "string" && body.note.trim()
        ? body.note.trim().slice(0, 2000)
        : null;

    const ref = adminDb.collection("campRegistrations").doc(registrationId);
    const snap = await ref.get();
    if (!snap.exists) {
      return NextResponse.json({ error: "Registration not found" }, { status: 404 });
    }

    const now = new Date();
    await ref.update({
      "followUp.reviewed": reviewed,
      "followUp.reviewedByName": reviewed ? caller.name || caller.email || "Admin" : null,
      "followUp.reviewedAt": reviewed ? now : null,
      "followUp.reviewNote": note,
      updatedAt: now,
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error reviewing camp follow-up:", error);
    return NextResponse.json({ error: "Failed to save the review" }, { status: 500 });
  }
}
