import { NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import { DEFAULT_CAMP_ID, buildCampPaymentReference } from "@/lib/camps";
import {
  serializeFollowUpCall,
  serializeFollowUpSummary,
} from "@/lib/camp-follow-ups";
import {
  CALLS_COLLECTION,
  getEligibleCallers,
  getFollowUpCaller,
} from "./_shared";

export const dynamic = "force-dynamic";

/**
 * GET /api/camp-follow-ups?campId=
 *
 * The call list: every registered camper with just what a caller needs to
 * phone them (names, numbers, church/school, what the app shows for payment)
 * and their follow-up summary, plus the full call log for the camp. Medical
 * notes, addresses and emails are deliberately left out — callers don't need
 * them. Camp admins also get the list of people they can assign calls to.
 */
export async function GET(request: Request) {
  try {
    const caller = await getFollowUpCaller();
    if (!caller) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }
    if (!caller.can.call) {
      return NextResponse.json({ error: "Insufficient permissions" }, { status: 403 });
    }

    const campId = new URL(request.url).searchParams.get("campId") || DEFAULT_CAMP_ID;

    // Single-field filters only, sorted in memory — no composite index needed.
    const [regSnap, callSnap, callers] = await Promise.all([
      adminDb.collection("campRegistrations").where("campId", "==", campId).get(),
      adminDb.collection(CALLS_COLLECTION).where("campId", "==", campId).get(),
      caller.can.manage ? getEligibleCallers() : Promise.resolve(null),
    ]);

    const registrations = regSnap.docs
      .map((doc) => {
        const d = doc.data();
        return {
          id: doc.id,
          firstName: (d.firstName as string) ?? "",
          lastName: (d.lastName as string) ?? "",
          gender: (d.gender as string) ?? null,
          churchOrSchool: (d.churchOrSchool as string) ?? null,
          phone: (d.phone as string) ?? null,
          parentName: (d.parentName as string) ?? null,
          parentRelationship: (d.parentRelationship as string) ?? null,
          parentAltPhone: (d.parentAltPhone as string) ?? null,
          emergencyContactName: (d.emergencyContactName as string) ?? null,
          emergencyContactPhone: (d.emergencyContactPhone as string) ?? null,
          paymentStatus: (d.paymentStatus as string) ?? "UNPAID",
          paymentAmount: typeof d.paymentAmount === "number" ? d.paymentAmount : null,
          // The reference the family quotes when sending mobile money.
          payReference: buildCampPaymentReference(doc.id),
          paymentMarkedAt: d.paymentMarkedAt?.toDate?.()?.toISOString() ?? null,
          sponsorName: (d.sponsorName as string) ?? null,
          sponsored: Boolean(d.sponsorshipId),
          createdAt:
            d.createdAt?.toDate?.()?.toISOString() ?? new Date(0).toISOString(),
          followUp: serializeFollowUpSummary(d.followUp),
        };
      })
      .sort((a, b) =>
        `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`)
      );

    const calls = callSnap.docs
      .map((doc) => serializeFollowUpCall(doc.id, doc.data()))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    return NextResponse.json({
      viewer: {
        uid: caller.uid,
        name: caller.name,
        canManage: caller.can.manage,
      },
      registrations,
      calls,
      callers,
    });
  } catch (error) {
    console.error("Error loading camp follow-ups:", error);
    return NextResponse.json({ error: "Failed to load the call list" }, { status: 500 });
  }
}
