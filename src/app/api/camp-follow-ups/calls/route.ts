import { NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import {
  FOLLOW_UP_ATTENDANCE,
  FOLLOW_UP_OUTCOMES,
  FOLLOW_UP_PAYMENTS,
  type FollowUpAttendance,
  type FollowUpOutcome,
  type FollowUpPayment,
} from "@/lib/camp-follow-ups";
import {
  CALLS_COLLECTION,
  getFollowUpCaller,
  recomputeFollowUpSummary,
} from "../_shared";

export const dynamic = "force-dynamic";

const MAX_TEXT = 2000;

function text(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim().slice(0, MAX_TEXT);
  return trimmed || null;
}

/**
 * POST /api/camp-follow-ups/calls — log one call to a camper.
 *
 * Anyone with the calling permission may log a call for any camper (a caller
 * covering for someone else is fine — the log says who called). Answers are
 * only kept when the caller actually spoke to them.
 */
export async function POST(request: Request) {
  try {
    const caller = await getFollowUpCaller();
    if (!caller) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }
    if (!caller.can.call) {
      return NextResponse.json({ error: "Insufficient permissions" }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const registrationId = typeof body.registrationId === "string" ? body.registrationId : "";
    if (!registrationId) {
      return NextResponse.json({ error: "Missing registration" }, { status: 400 });
    }

    const outcome = body.outcome as FollowUpOutcome;
    if (!FOLLOW_UP_OUTCOMES.includes(outcome)) {
      return NextResponse.json({ error: "Choose how the call went" }, { status: 400 });
    }

    const reached = outcome === "REACHED";
    let attendance: FollowUpAttendance | null = null;
    let payment: FollowUpPayment | null = null;
    let amountPaid: number | null = null;
    let expectedPaymentDate: string | null = null;
    let needs: string | null = null;

    if (reached) {
      if (body.attendance != null) {
        if (!FOLLOW_UP_ATTENDANCE.includes(body.attendance)) {
          return NextResponse.json({ error: "Invalid attendance answer" }, { status: 400 });
        }
        attendance = body.attendance;
      }
      if (body.payment != null) {
        if (!FOLLOW_UP_PAYMENTS.includes(body.payment)) {
          return NextResponse.json({ error: "Invalid payment answer" }, { status: 400 });
        }
        payment = body.payment;
      }
      if (payment === "PAID_PART" && body.amountPaid != null && body.amountPaid !== "") {
        const amount = Number(body.amountPaid);
        if (!Number.isFinite(amount) || amount < 0 || amount > 1_000_000) {
          return NextResponse.json({ error: "Invalid amount paid" }, { status: 400 });
        }
        amountPaid = amount;
      }
      if (payment === "PAID_PART" || payment === "NOT_PAID") {
        const date = text(body.expectedPaymentDate);
        if (date) {
          if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
            return NextResponse.json({ error: "Invalid payment date" }, { status: 400 });
          }
          expectedPaymentDate = date;
        }
      }
      needs = text(body.needs);
    }

    const regRef = adminDb.collection("campRegistrations").doc(registrationId);
    const regSnap = await regRef.get();
    if (!regSnap.exists) {
      return NextResponse.json({ error: "Registration not found" }, { status: 404 });
    }
    const reg = regSnap.data()!;

    const callRef = adminDb.collection(CALLS_COLLECTION).doc();
    await callRef.set({
      campId: reg.campId,
      registrationId,
      camperName: `${reg.firstName ?? ""} ${reg.lastName ?? ""}`.trim(),
      callerUid: caller.uid,
      callerName: caller.name || caller.email || "Unknown",
      outcome,
      attendance,
      payment,
      amountPaid,
      expectedPaymentDate,
      needs,
      notes: text(body.notes),
      flagged: body.flagged === true,
      createdAt: new Date(),
    });

    await recomputeFollowUpSummary(registrationId, { markUnreviewed: true });

    return NextResponse.json({ success: true, id: callRef.id });
  } catch (error) {
    console.error("Error logging camp follow-up call:", error);
    return NextResponse.json({ error: "Failed to save the call" }, { status: 500 });
  }
}

/**
 * DELETE /api/camp-follow-ups/calls?id= — remove a mistaken call log.
 * The person who logged it, or a camp admin.
 */
export async function DELETE(request: Request) {
  try {
    const caller = await getFollowUpCaller();
    if (!caller) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const id = new URL(request.url).searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Missing call id" }, { status: 400 });
    }

    const ref = adminDb.collection(CALLS_COLLECTION).doc(id);
    const snap = await ref.get();
    if (!snap.exists) {
      return NextResponse.json({ error: "Call not found" }, { status: 404 });
    }
    const data = snap.data()!;
    const isAuthor = data.callerUid === caller.uid && caller.can.call;
    if (!isAuthor && !caller.can.manage) {
      return NextResponse.json(
        { error: "Only the person who logged this call or a camp admin can remove it" },
        { status: 403 }
      );
    }

    await ref.delete();
    if (typeof data.registrationId === "string") {
      await recomputeFollowUpSummary(data.registrationId, { markUnreviewed: false });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting camp follow-up call:", error);
    return NextResponse.json({ error: "Failed to remove the call" }, { status: 500 });
  }
}
