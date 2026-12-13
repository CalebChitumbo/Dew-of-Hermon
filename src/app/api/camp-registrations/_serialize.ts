import { serializeFollowUpSummary } from "@/lib/camp-follow-ups";

export function serializeRegistration(
  id: string,
  data: FirebaseFirestore.DocumentData
) {
  return {
    id,
    campId: data.campId,
    registrantType: data.registrantType ?? null,
    firstName: data.firstName,
    lastName: data.lastName,
    dateOfBirth: data.dateOfBirth,
    gender: data.gender,
    phone: data.phone,
    email: data.email ?? null,
    churchOrSchool: data.churchOrSchool,
    emergencyContactName: data.emergencyContactName,
    emergencyContactPhone: data.emergencyContactPhone,
    emergencyContactRelationship: data.emergencyContactRelationship ?? null,
    medicalNotes: data.medicalNotes ?? null,
    allergies: data.allergies ?? null,
    medications: data.medications ?? null,
    tshirtSize: data.tshirtSize ?? null,
    dietaryPreference: data.dietaryPreference ?? null,
    parentName: data.parentName ?? null,
    parentRelationship: data.parentRelationship ?? null,
    parentAltPhone: data.parentAltPhone ?? null,
    parentEmail: data.parentEmail ?? null,
    address: data.address ?? null,
    dropoffLocation: data.dropoffLocation ?? null,
    notes: data.notes ?? null,
    consentGiven: data.consentGiven ?? false,
    submittedByUid: data.submittedByUid ?? null,
    submittedByEmail: data.submittedByEmail ?? null,
    paymentStatus: data.paymentStatus,
    paymentAmount: data.paymentAmount ?? null,
    paymentReference: data.paymentReference ?? null,
    paymentNotes: data.paymentNotes ?? null,
    paymentMarkedBy: data.paymentMarkedBy ?? null,
    paymentMarkedByName: data.paymentMarkedByName ?? null,
    paymentMarkedAt: data.paymentMarkedAt?.toDate?.()?.toISOString() ?? null,
    sponsorshipId: data.sponsorshipId ?? null,
    sponsorName: data.sponsorName ?? null,
    sponsorshipAssignedBy: data.sponsorshipAssignedBy ?? null,
    sponsorshipAssignedByName: data.sponsorshipAssignedByName ?? null,
    sponsorshipAssignedAt:
      data.sponsorshipAssignedAt?.toDate?.()?.toISOString() ?? null,
    checkInCode: data.checkInCode ?? null,
    checkedIn: data.checkedIn ?? false,
    checkedInAt: data.checkedInAt?.toDate?.()?.toISOString() ?? null,
    checkedInBy: data.checkedInBy ?? null,
    checkedInByName: data.checkedInByName ?? null,
    // Final departure from camp (see /manage/rops-camp/check-in).
    checkedOut: data.checkedOut ?? false,
    checkedOutAt: data.checkedOutAt?.toDate?.()?.toISOString() ?? null,
    checkedOutBy: data.checkedOutBy ?? null,
    checkedOutByName: data.checkedOutByName ?? null,
    qrEmailSentAt: data.qrEmailSentAt?.toDate?.()?.toISOString() ?? null,
    qrEmailSentTo: data.qrEmailSentTo ?? null,
    qrEmailCount: data.qrEmailCount ?? 0,
    // Temporarily off-site on an approved exit pass (see /manage/rops-camp/passes).
    onPass: data.onPass ?? false,
    activePassId: data.activePassId ?? null,
    // Pre-camp phone follow-up (see /manage/rops-camp/follow-up).
    followUp: serializeFollowUpSummary(data.followUp),
    createdAt:
      data.createdAt?.toDate?.()?.toISOString() ?? new Date().toISOString(),
    updatedAt:
      data.updatedAt?.toDate?.()?.toISOString() ?? new Date().toISOString(),
  };
}
