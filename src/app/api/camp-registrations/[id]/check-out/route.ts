import { NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import {
  getCallerWithDepartments,
  callerCanManageCampRegistrations,
} from "../../_auth";
import { serializeRegistration } from "../../_serialize";

export const dynamic = "force-dynamic";

/**
 * Admin: record that a camper has left camp for good (or undo it).
 * Body: { checkedOut: boolean }
 *
 * This is the final departure, not a temporary exit pass. Only a camper who
 * was checked in can be checked out, and a camper who is currently off-site
 * on an exit pass must be scanned back in at the gate first, so the pass
 * register never shows someone as "out on pass" after they've gone home.
 * The arrival record (`checkedIn`) is kept, so the register shows both facts.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const caller = await getCallerWithDepartments();
    if (!caller) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }
    if (!(await callerCanManageCampRegistrations(caller))) {
      return NextResponse.json({ error: "Insufficient permissions" }, { status: 403 });
    }

    const { id } = await params;
    const body = await request.json().catch(() => ({}));
    if (typeof body.checkedOut !== "boolean") {
      return NextResponse.json(
        { error: "checkedOut must be a boolean" },
        { status: 400 }
      );
    }
    const checkingOut: boolean = body.checkedOut;

    const ref = adminDb.collection("campRegistrations").doc(id);

    // Transaction so two phones scanning the same camper can't race the
    // checks below against a gate scan or another check-out.
    const outcome = await adminDb.runTransaction(async (tx) => {
      const doc = await tx.get(ref);
      if (!doc.exists) {
        return { status: 404, error: "Registration not found" } as const;
      }
      const data = doc.data()!;
      const now = new Date();

      if (checkingOut) {
        if (data.checkedOut === true) {
          return { status: 409, error: "This camper has already checked out of camp." } as const;
        }
        if (data.checkedIn !== true) {
          return {
            status: 409,
            error: "This camper was never checked in. Check them in first, then check them out.",
          } as const;
        }
        if (data.onPass === true) {
          return {
            status: 409,
            error:
              "This camper is out on an exit pass. Scan the pass back in at the gate before checking them out.",
          } as const;
        }
        tx.update(ref, {
          checkedOut: true,
          checkedOutAt: now,
          checkedOutBy: caller.uid,
          checkedOutByName: caller.name,
          updatedAt: now,
        });
      } else {
        tx.update(ref, {
          checkedOut: false,
          checkedOutAt: null,
          checkedOutBy: null,
          checkedOutByName: null,
          updatedAt: now,
        });
      }
      return { status: 200 } as const;
    });

    if (outcome.status !== 200) {
      return NextResponse.json({ error: outcome.error }, { status: outcome.status });
    }

    const updated = await ref.get();
    return NextResponse.json({
      success: true,
      registration: serializeRegistration(updated.id, updated.data()!),
    });
  } catch (error) {
    console.error("Error updating camp check-out:", error);
    return NextResponse.json(
      { error: "Failed to update check-out" },
      { status: 500 }
    );
  }
}
