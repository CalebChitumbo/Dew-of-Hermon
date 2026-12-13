// ─── Enums ───

export type UserRole = "SUPER_ADMIN" | "VICE_CHAIRPERSON" | "ADMIN" | "DEPARTMENT_LEAD" | "YOUTH_LEADER" | "MEMBER";

export type AssignmentStatus = "PENDING" | "CONFIRMED" | "DECLINED" | "NO_RESPONSE";

export type EventType = "POTTERS_WHEEL_SERVICE" | "ROPS_CAMP" | "RETREAT" | "SPECIAL_EVENT" | "MEETING" | "OUTREACH";

export type ReminderDay = "MONDAY" | "THURSDAY" | "SATURDAY";

export type LifeGroup = "BRIDGE" | "ANCHOR" | "CORNERSTONE";

export type EventApprovalStatus =
  | "DRAFT"
  | "PENDING_DISPATCH"
  | "PENDING_STAKEHOLDERS"
  | "PENDING_VICE_CHAIR"
  | "PENDING_CHAIR"
  | "APPROVED"
  | "REJECTED"
  | "CHANGES_REQUESTED";

export type TransportRequestStatus =
  | "PENDING_DETAILS"
  | "PENDING_TREASURER"
  | "APPROVED"
  | "REJECTED_TREASURER"
  | "CANCELLED";

export type BudgetRequestStatus =
  | "PENDING_TREASURER"
  | "APPROVED"
  | "REJECTED"
  | "CANCELLED";

export type MediaRequestStatus =
  | "PENDING_MEDIA"
  | "CONFIRMED"
  | "DECLINED"
  | "CANCELLED";

export type FoodRequestStatus =
  | "PENDING_FOOD"
  | "CONFIRMED"
  | "DECLINED"
  | "CANCELLED";

export type DepartmentJoinRequestStatus =
  | "PENDING_MANAGER"
  | "PENDING_CHAIR"
  | "APPROVED"
  | "REJECTED"
  | "CANCELLED";

export type FollowUpStatus =
  | "PENDING_LEAD_APPROVAL"
  | "REJECTED"
  | "NEW_CONTACT"
  | "ASSIGNED"
  | "CONTACTED"
  | "FIRST_VISIT"
  | "REGULAR_ATTENDEE"
  | "MEMBER";

export type FollowUpSource = "CAMPUS_MINISTRY" | "LIFE_GROUPS";

export type TalentSubmissionStatus =
  | "PENDING_REVIEW"
  | "SHORTLISTED"
  | "SLOTTED"
  | "COMPLETED"
  | "DECLINED"
  | "WITHDRAWN";

export type TalentCategory =
  | "SINGING"
  | "INSTRUMENTS"
  | "DANCE"
  | "DRAMA"
  | "POETRY_SPOKEN_WORD"
  | "PREACHING_TEACHING"
  | "MEDIA_CREATIVE"
  | "ART_DESIGN"
  | "TECH"
  | "OTHER";

export type FollowUpReason = "NEW_VISITOR" | "RETURNING_AFTER_ABSENCE" | "NEEDS_PASTORAL_SUPPORT" | "OTHER";

export type EventRoleTier = "CORE" | "DEPARTMENT";

// ─── Document Types ───

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: UserRole;
  departmentIds: string[];
  leadsDepartmentIds: string[];
  /**
   * ROPs Leader designation — gives the ROPs Camp platform (see
   * ROPS_LEADER_FEATURES) on top of whatever their role is.
   */
  isRopsLeader?: boolean;
  profileImage: string | null;
  isActive: boolean;
  pushEnabled?: boolean;
  lifeGroup: LifeGroup | null;
  isStudent: boolean;
  institutionId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface Department {
  id: string;
  name: string;
  description: string | null;
  icon: string;
  order: number;
  createdAt: Date;
}

export interface ServiceRole {
  id: string;
  name: string;
  departmentId: string;
  description: string | null;
  emailSubject: string;
  emailBody: string;
  reminderSchedule: ReminderDay[];
  arrivalTime: string | null;
  timeSlot: string | null;
  order: number;
}

export interface AppEvent {
  id: string;
  title: string;
  description: string | null;
  type: EventType;
  startDate: Date;
  endDate: Date | null;
  venue: string;
  isRecurring: boolean;
  createdBy: string;
  lifeGroupTarget: LifeGroup | "ALL" | null;
  approvalStatus: EventApprovalStatus;
  approvalComments: string | null;
  approvedBy: string | null;
  approvedAt: Date | null;
  createdByDepartmentId: string | null;
  coreRoles: EventCoreRole[];
  speaker: string | null;
  objective: string | null;
  isPaid: boolean;
  attendanceFee: number | null;
  attendanceFeeCurrency: string | null;
  transportRequired: boolean;
  transportNeeds: string | null;
  transportRequestId: string | null;
  budgetRequested: boolean;
  budgetAmount: number | null;
  budgetCurrency: string | null;
  budgetPurpose: string | null;
  budgetRequestId: string | null;
  mediaRequired: boolean;
  mediaNeeds: string | null;
  mediaRequestId: string | null;
  foodRequired: boolean;
  foodNeeds: string | null;
  foodRequestId: string | null;
  // Executive sign-off audit trail (Events Lead → Vice Chair → Chairperson)
  viceChairApprovedBy: string | null;
  viceChairApprovedAt: Date | null;
  chairApprovedBy: string | null;
  chairApprovedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface TransportRequestStatusHistoryEntry {
  status: TransportRequestStatus;
  changedBy: string;
  changedByName: string;
  changedAt: Date;
  comments: string | null;
}

export interface TransportRequest {
  id: string;
  eventId: string;
  eventTitle: string;
  eventStartDate: Date;
  needsDescription: string;
  status: TransportRequestStatus;

  // Coordinator-supplied
  vehicleType: string | null;
  vehicleCount: number | null;
  estimatedCost: number | null;
  currency: string | null;
  pickupLocation: string | null;
  dropoffLocation: string | null;
  pickupTime: Date | null;
  returnTime: Date | null;
  coordinatorNotes: string | null;

  // Actor metadata
  routedBy: string | null;
  routedByName: string | null;
  routedAt: Date | null;
  filledBy: string | null;
  filledByName: string | null;
  filledAt: Date | null;
  treasurerId: string | null;
  treasurerName: string | null;
  treasurerDecidedAt: Date | null;
  treasurerComments: string | null;

  statusHistory: TransportRequestStatusHistoryEntry[];
  createdAt: Date;
  updatedAt: Date;
}

export interface BudgetRequestStatusHistoryEntry {
  status: BudgetRequestStatus;
  changedBy: string;
  changedByName: string;
  changedAt: Date;
  comments: string | null;
}

export interface BudgetRequest {
  id: string;
  eventId: string;
  eventTitle: string;
  eventStartDate: Date;

  requestedAmount: number;
  currency: string;
  purpose: string;
  requestedBy: string;
  requestedByName: string;

  status: BudgetRequestStatus;

  // Treasurer decision
  approvedAmount: number | null;
  treasurerId: string | null;
  treasurerName: string | null;
  treasurerDecidedAt: Date | null;
  treasurerComments: string | null;

  statusHistory: BudgetRequestStatusHistoryEntry[];
  createdAt: Date;
  updatedAt: Date;
}

export interface MediaRequestStatusHistoryEntry {
  status: MediaRequestStatus;
  changedBy: string;
  changedByName: string;
  changedAt: Date;
  comments: string | null;
}

export interface MediaRequest {
  id: string;
  eventId: string;
  eventTitle: string;
  eventStartDate: Date;
  needsDescription: string;
  status: MediaRequestStatus;

  // The three media roles, assigned by the Media coordinator at confirmation.
  soundUserId: string | null;
  soundUserName: string | null;
  publicityUserId: string | null;
  publicityUserName: string | null;
  coverageUserId: string | null;
  coverageUserName: string | null;
  coordinatorNotes: string | null;

  // Actor metadata
  routedBy: string | null;
  routedByName: string | null;
  routedAt: Date | null;
  confirmedBy: string | null;
  confirmedByName: string | null;
  confirmedAt: Date | null;

  statusHistory: MediaRequestStatusHistoryEntry[];
  createdAt: Date;
  updatedAt: Date;
}

export interface FoodRequestStatusHistoryEntry {
  status: FoodRequestStatus;
  changedBy: string;
  changedByName: string;
  changedAt: Date;
  comments: string | null;
}

export interface FoodRequest {
  id: string;
  eventId: string;
  eventTitle: string;
  eventStartDate: Date;
  needsDescription: string;
  status: FoodRequestStatus;

  // Food Logistics planning, supplied at confirmation.
  headcount: number | null;
  menuPlan: string | null;
  coordinatorNotes: string | null;

  // FK to a food-originated budget request (reuses the budgetRequests collection).
  budgetRequestId: string | null;

  // Actor metadata
  routedBy: string | null;
  routedByName: string | null;
  routedAt: Date | null;
  confirmedBy: string | null;
  confirmedByName: string | null;
  confirmedAt: Date | null;

  statusHistory: FoodRequestStatusHistoryEntry[];
  createdAt: Date;
  updatedAt: Date;
}

export interface DepartmentJoinRequestHistoryEntry {
  status: DepartmentJoinRequestStatus;
  changedBy: string;
  changedByName: string;
  changedAt: Date;
  comments: string | null;
}

/**
 * A member's request to join a department. Flows through a two-stage
 * approval chain: the department Manager (DEPARTMENT_LEAD) recommends it,
 * then the Chairperson (SUPER_ADMIN) gives final approval, at which point
 * the member is added to the department. Departments with no manager skip
 * straight to the Chairperson.
 */
export interface DepartmentJoinRequest {
  id: string;
  departmentId: string;
  departmentName: string;

  userId: string;
  userName: string;
  userEmail: string | null;
  /** Optional note from the requester ("why I'd like to join"). */
  message: string | null;

  status: DepartmentJoinRequestStatus;

  // Manager recommendation stage
  managerId: string | null;
  managerName: string | null;
  managerDecidedAt: Date | null;
  managerComments: string | null;

  // Chairperson final decision stage
  chairId: string | null;
  chairName: string | null;
  chairDecidedAt: Date | null;
  chairComments: string | null;

  statusHistory: DepartmentJoinRequestHistoryEntry[];
  createdAt: Date;
  updatedAt: Date;
}

export interface TalentSubmissionHistoryEntry {
  status: TalentSubmissionStatus;
  changedBy: string;
  changedByName: string;
  changedAt: Date;
  comments: string | null;
}

/**
 * A member putting a talent forward so leadership knows it exists and can
 * decide when to slot them into an opportunity (a service item, an event
 * slot, a showcase). Lifecycle: the member submits (PENDING_REVIEW),
 * leadership shortlists them into the talent pool (SHORTLISTED) or declines
 * with feedback (DECLINED), then slots them into a concrete opportunity
 * (SLOTTED) and finally marks it done (COMPLETED). The member can withdraw
 * an unslotted submission (WITHDRAWN).
 */
export interface TalentSubmission {
  id: string;

  userId: string;
  userName: string;
  userEmail: string | null;

  category: TalentCategory;
  /** What the talent is, when category is OTHER. */
  categoryOther: string | null;
  /** Short headline, e.g. "Acoustic guitar & lead vocals". */
  title: string;
  /** The member's own description of their talent. */
  description: string;
  /** Optional background — how long they've done it, where, training. */
  experience: string | null;
  /** Optional link to a video/audio sample of them performing. */
  sampleLink: string | null;
  /** When they'd be available to showcase (free text). */
  availabilityNote: string | null;

  status: TalentSubmissionStatus;

  // Leadership review stage
  reviewedBy: string | null;
  reviewedByName: string | null;
  reviewedAt: Date | null;
  reviewComments: string | null;

  // Opportunity slotting stage
  opportunityTitle: string | null;
  opportunityDate: Date | null;
  opportunityNotes: string | null;
  slottedBy: string | null;
  slottedByName: string | null;
  slottedAt: Date | null;

  statusHistory: TalentSubmissionHistoryEntry[];
  createdAt: Date;
  updatedAt: Date;
}

export interface Service {
  id: string;
  eventId: string;
  theme: string | null;
  serviceTime: string;
  programNotes: string | null;
  attendanceCount: number | null;
  isArchived: boolean;
  /** True when the rota was opened automatically ahead of the Sunday. */
  autoProvisioned?: boolean;
  /** Set once department heads have been notified the rota is open. */
  rotaOpenNotifiedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface ServiceAssignment {
  id: string;
  serviceId: string;
  roleId: string;
  roleName: string;
  userId: string;
  userName: string;
  userEmail: string;
  userPhone: string | null;
  status: AssignmentStatus;
  emailSent: boolean;
  emailSentAt: Date | null;
  confirmedAt: Date | null;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface ChecklistItem {
  id: string;
  serviceId: string;
  task: string;
  category: string;
  isCompleted: boolean;
  completedBy: string | null;
  order: number;
  updatedAt: Date;
}

export interface Affirmation {
  id: string;
  title: string;
  content: string;
  serviceId: string | null;
  authorId: string;
  authorName: string;
  createdAt: Date;
  updatedAt: Date;
}

/** Colour a user can apply when highlighting a Bible verse. */
export type BibleHighlightColor = "gold" | "sage" | "blue" | "rose" | "lavender";

/**
 * A verse a user has saved or highlighted in the Bible reader. Stored per-user
 * in the `bibleBookmarks` collection, keyed by `verseKey` (see lib/bible/api).
 */
export interface BibleBookmark {
  id: string;
  userId: string;
  translation: string;
  bookId: number;
  bookName: string;
  chapter: number;
  verse: number;
  /** Snapshot of the verse text at save time, for the bookmarks list. */
  text: string;
  /** A highlight colour, or null for a plain (uncoloured) bookmark. */
  color: BibleHighlightColor | null;
  note: string | null;
  createdAt: Date;
}

export type EmailDeliveryStatus = "pending" | "queued" | "delivered" | "failed" | "skipped";

export interface Notification {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: "reminder" | "assignment" | "event" | "announcement";
  isRead: boolean;
  link: string | null;
  emailStatus: EmailDeliveryStatus;
  emailDocId: string | null;
  emailError: string | null;
  createdAt: Date;
}

export interface ReminderLog {
  id: string;
  serviceId: string;
  reminderDay: ReminderDay;
  sentAt: Date;
  recipientCount: number;
  errors: string | null;
}

export interface UserAvailability {
  date: string;
  available: boolean;
  reason: string | null;
}

// ─── Department Tasks ───

export type TaskStatus = "TODO" | "IN_PROGRESS" | "DONE";
export type TaskPriority = "LOW" | "MEDIUM" | "HIGH" | "URGENT";

export interface DepartmentTask {
  id: string;
  departmentId: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  assigneeId: string | null;
  assigneeName: string | null;
  dueDate: Date | null;
  createdBy: string;
  createdByName: string;
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

// ─── Event Roles ───

export interface EventCoreRole {
  role: string;
  assignedUserId: string | null;
  assignedUserName: string | null;
}

export interface EventDepartmentRole {
  id: string;
  eventId: string;
  departmentId: string;
  departmentName: string;
  role: string;
  assignedUserId: string | null;
  assignedUserName: string | null;
  assignedAt: Date | null;
  createdAt: Date;
}

// ─── Event Reports (Post-Event Reporting) ───

export type EventReportStatus =
  | "DRAFT"
  | "SUBMITTED"
  | "REVIEWED"
  | "CHANGES_REQUESTED";

export type ObjectivesMetRating = 1 | 2 | 3 | 4 | 5;

export interface EventReportFinances {
  budget: number | null;
  actualSpend: number | null;
  notes: string | null;
}

export interface EventReport {
  id: string;
  eventId: string;
  eventTitle: string;
  eventStartDate: Date;
  eventEndDate: Date | null;
  eventType: EventType;
  createdByDepartmentId: string | null;

  initiatorId: string;
  initiatorName: string;
  initiatorEmail: string | null;

  attendanceCount: number | null;
  objectivesMetRating: ObjectivesMetRating | null;
  highlights: string;
  challenges: string;
  lessonsLearned: string;
  recommendations: string;
  finances: EventReportFinances | null;
  mediaLink: string | null;
  additionalComments: string | null;

  status: EventReportStatus;
  submittedAt: Date | null;
  reviewedBy: string | null;
  reviewedByName: string | null;
  reviewedAt: Date | null;
  reviewComments: string | null;

  createdAt: Date;
  updatedAt: Date;
}

// ─── Follow-Up Pipeline ───

export interface FollowUpCard {
  id: string;
  name: string;
  phone: string;
  source: FollowUpSource;
  sourceDetail: string;
  status: FollowUpStatus;
  reason: FollowUpReason | null;
  notes: string;
  dateOfContact: Date;
  assigneeId: string | null;
  assigneeName: string | null;
  createdBy: string;
  createdByName: string;
  /** Role of the person who submitted the card. Used to gate the dept-lead approval flow. */
  submittedByRole: UserRole | null;
  /** When approval is required, the dept lead that approved/rejected the card. */
  approvedBy: string | null;
  approvedByName: string | null;
  approvedAt: Date | null;
  rejectionReason: string | null;
  statusHistory: { status: FollowUpStatus; changedBy: string; changedAt: Date }[];
  createdAt: Date;
  updatedAt: Date;
}

// ─── Campus Ministry / Life Groups Devotionals ───

export type DevotionalScope = "CAMPUS_MINISTRY" | "LIFE_GROUPS";

export interface Devotional {
  id: string;
  /** Which audience this devotional was posted for. Defaults to
   * CAMPUS_MINISTRY for backwards compatibility with older posts that
   * predate the scope field. */
  scope: DevotionalScope;
  title: string;
  content: string;
  /** ISO date (yyyy-mm-dd) for the start of the week this devotional covers */
  weekStartDate: string;
  /** Optional theme/scripture reference shown alongside the title */
  scriptureReference: string | null;
  authorId: string;
  authorName: string;
  createdAt: Date;
  updatedAt: Date;
}

// ─── Institutions ───

export interface Institution {
  id: string;
  name: string;
  isActive: boolean;
  order: number;
  createdAt: Date;
}

// ─── ROPs Camp Registrations ───

export type CampGender = "MALE" | "FEMALE";

export type CampPaymentStatus = "UNPAID" | "PAID" | "REFUNDED";

export type CampTShirtSize = "XS" | "S" | "M" | "L" | "XL" | "XXL";

export type CampDropoffLocation = "CHURCH" | "CAMPSITE";

export interface CampRegistration {
  id: string;
  /** Identifier for the camp the person is registering for, e.g. "rops-x-2026". */
  campId: string;
  firstName: string;
  lastName: string;
  /** ISO date string (yyyy-mm-dd). */
  dateOfBirth: string;
  gender: CampGender;
  phone: string;
  email: string | null;
  churchOrSchool: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  emergencyContactRelationship: string | null;
  medicalNotes: string | null;
  allergies: string | null;
  medications: string | null;
  tshirtSize: CampTShirtSize;
  dietaryPreference: string | null;
  parentName: string | null;
  parentRelationship: string | null;
  parentAltPhone: string | null;
  parentEmail: string | null;
  address: string | null;
  dropoffLocation: CampDropoffLocation | null;
  notes: string | null;
  consentGiven: boolean;
  paymentStatus: CampPaymentStatus;
  paymentAmount: number | null;
  paymentReference: string | null;
  paymentNotes: string | null;
  paymentMarkedBy: string | null;
  paymentMarkedByName: string | null;
  paymentMarkedAt: Date | null;
  /** Sponsorship pledge this camper is assigned to, if any. */
  sponsorshipId: string | null;
  /** Denormalized sponsor name for display in registers. */
  sponsorName: string | null;
  sponsorshipAssignedBy: string | null;
  sponsorshipAssignedByName: string | null;
  sponsorshipAssignedAt: Date | null;
  /**
   * Secret code embedded in the camper's QR pass. Scanning the QR at the
   * camp gate resolves this code to the registration so admins can see
   * payment status and mark arrival. Generated at registration time
   * (backfilled lazily for older rows when a QR email is sent).
   */
  checkInCode: string | null;
  checkedIn: boolean;
  checkedInAt: Date | null;
  checkedInBy: string | null;
  checkedInByName: string | null;
  /**
   * Final departure: the camper has left camp for good (end of camp, or sent
   * home). Recorded by scanning the same QR pass on the check-in screen. Not
   * the same as `onPass`, which is a temporary absence on an exit pass.
   * `checkedIn` stays true so the register keeps both arrival and departure.
   */
  checkedOut: boolean;
  checkedOutAt: Date | null;
  checkedOutBy: string | null;
  checkedOutByName: string | null;
  /** Tracking for the registration-details + QR email. */
  qrEmailSentAt: Date | null;
  qrEmailSentTo: string | null;
  qrEmailCount: number;
  /**
   * True while the camper is temporarily off-site on an approved exit pass
   * (scanned out at the gate, not yet scanned back in). The arrival record
   * (`checkedIn`) is left untouched so the register keeps both facts.
   */
  onPass: boolean;
  /** The exit pass the camper is currently out on, if any. */
  activePassId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

// ─── ROPs Camp Exit Passes ───

/**
 * A camper's request to leave camp temporarily. Three sign-offs in order —
 * Admissions, Camp Manager, Chairperson — and only the Chairperson's approval
 * issues the QR pass ticket the gate scans.
 */
export type CampPassStatus =
  | "PENDING_ADMISSIONS"
  | "PENDING_MANAGER"
  | "PENDING_CHAIR"
  /** Chair approved; pass ticket issued and emailed, awaiting the gate scan out. */
  | "APPROVED"
  /** Scanned out at the gate — camper is off-site. */
  | "OUT"
  /** Scanned back in — the pass is spent and no longer valid. */
  | "RETURNED"
  | "REJECTED"
  | "CANCELLED";

/** The three approval stages, in order. */
export type CampPassStage = "ADMISSIONS" | "MANAGER" | "CHAIR";

/** Where the request came from: the camper/guardian online, or the desk. */
export type CampPassRequestSource = "CAMPER" | "ADMISSIONS";

export interface CampPassStatusHistoryEntry {
  status: CampPassStatus;
  changedBy: string;
  changedByName: string;
  changedAt: Date;
  comments: string | null;
}

export interface CampPass {
  id: string;
  campId: string;
  registrationId: string;
  /** Denormalized camper details so queues and the gate render without joins. */
  camperName: string;
  camperFirstName: string;
  camperPhone: string | null;
  /** Where the pass ticket is emailed (guardian address preferred). */
  contactEmail: string | null;
  /** Why the camper needs to leave camp. */
  reason: string;
  destination: string | null;
  /** Who is collecting/escorting the camper — important for minors. */
  escortName: string | null;
  escortPhone: string | null;
  /** When the camper is expected back in camp. */
  expectedReturnAt: Date;
  status: CampPassStatus;
  requestSource: CampPassRequestSource;
  requestedByUid: string | null;
  requestedByName: string;

  admissionsId: string | null;
  admissionsName: string | null;
  admissionsDecidedAt: Date | null;
  admissionsComments: string | null;

  managerId: string | null;
  managerName: string | null;
  managerDecidedAt: Date | null;
  managerComments: string | null;

  chairId: string | null;
  chairName: string | null;
  chairDecidedAt: Date | null;
  chairComments: string | null;

  /** Which stage turned it down, when status is REJECTED. */
  rejectedStage: CampPassStage | null;

  /**
   * Secret code embedded in the issued QR ticket. Generated only when the
   * Chairperson approves — nothing scannable exists before that.
   */
  passCode: string | null;
  passIssuedAt: Date | null;
  passEmailSentAt: Date | null;
  passEmailSentTo: string | null;
  passEmailCount: number;

  /** Gate scan out (first and only permitted out-scan). */
  checkedOutAt: Date | null;
  checkedOutBy: string | null;
  checkedOutByName: string | null;
  /** Gate scan back in (second and final scan — the pass dies here). */
  checkedInAt: Date | null;
  checkedInBy: string | null;
  checkedInByName: string | null;
  /** Set when the return scan happened after `expectedReturnAt`. */
  returnedLate: boolean;

  statusHistory: CampPassStatusHistoryEntry[];
  createdAt: Date;
  updatedAt: Date;
}

// ─── ROPs Camp Sponsorships ───

/** How the sponsor expressed their pledge: a number of youth or a money figure. */
export type CampSponsorshipPledgeType = "SLOTS" | "AMOUNT";

export type CampSponsorshipPaymentStatus = "UNPAID" | "PARTIAL" | "PAID";

/**
 * A sponsorship pledge for a camp. Each pledge opens `slotsPledged`
 * sponsorship slots; admins assign registered campers to a pledge, which
 * consumes its slots (`slotsAssigned` is the denormalized, transactionally
 * maintained count of assignments).
 */
export interface CampSponsorship {
  id: string;
  campId: string;
  sponsorName: string;
  organization: string | null;
  phone: string;
  email: string | null;
  pledgeType: CampSponsorshipPledgeType;
  /** Number of youth this pledge covers (sponsorship slots opened). */
  slotsPledged: number;
  /** Money value of the pledge (slots × fee, or the figure as given). */
  amountPledged: number;
  /** Slots already consumed by assigned campers. Never exceeds slotsPledged. */
  slotsAssigned: number;
  notes: string | null;
  paymentStatus: CampSponsorshipPaymentStatus;
  /** Amount actually received from the sponsor so far. */
  amountReceived: number | null;
  paymentReference: string | null;
  paymentNotes: string | null;
  paymentMarkedBy: string | null;
  paymentMarkedByName: string | null;
  paymentMarkedAt: Date | null;
  submittedByUid: string | null;
  submittedByEmail: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface CampDefinition {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  capacity: number;
  fee: number;
  currency: string;
  venue?: string;
}

// ─── ROPs Camp Announcements (broadcast emails) ───

/** Which registrations a broadcast goes to. */
export type CampBroadcastAudience =
  | "ALL"
  | "PAID"
  | "UNPAID"
  | "SPONSORED"
  | "UNSPONSORED"
  | "CHECKED_IN"
  | "NOT_CHECKED_IN"
  | "SELECTED";

export type CampBroadcastOutcomeStatus = "sent" | "skipped" | "failed";

/** What happened to one camper's copy of a broadcast. */
export interface CampBroadcastOutcome {
  registrationId: string;
  /** Camper name at send time — the register can change afterwards. */
  name: string;
  to: string | null;
  status: CampBroadcastOutcomeStatus;
  reason?: string;
}

/**
 * One announcement typed once and delivered as a personalized copy to every
 * camper in the chosen audience. The body is stored exactly as typed —
 * `{{placeholders}}` and all — so it can be reused as the starting point for
 * the next announcement.
 */
export interface CampBroadcast {
  id: string;
  campId: string;
  /** Subject line as typed, placeholders unresolved. */
  subject: string;
  /** Body as typed, placeholders unresolved. */
  body: string;
  audience: CampBroadcastAudience;
  /** Registration ids picked by hand, when audience is SELECTED. */
  selectedIds: string[];
  /** Optional call-to-action button — usually a form to collect information. */
  ctaLabel: string | null;
  ctaUrl: string | null;
  /** Address camper replies are routed to. */
  replyTo: string | null;
  sentBy: string;
  sentByName: string;
  sentAt: Date;
  recipientCount: number;
  sentCount: number;
  skippedCount: number;
  failedCount: number;
  /** Per-camper delivery result, capped to keep the document small. */
  outcomes: CampBroadcastOutcome[];
}

// ─── ROPs Camp Meals ───

export type CampMealSlot = "BREAKFAST" | "LUNCH" | "DINNER";

/**
 * One serving of one meal on one day — the unit a camper is ticked off
 * against. Sittings are derived from the camp's static meal plan, never
 * stored, so the set is identical on every device (including offline ones).
 */
export interface CampMealSitting {
  /** `${campId}_${date}_${slot}` — also the prefix of every scan doc id. */
  id: string;
  campId: string;
  /** yyyy-MM-dd. */
  date: string;
  slot: CampMealSlot;
  /** "Friday lunch" — what the server sees on the sitting picker. */
  label: string;
  /** Local HH:mm window used to auto-select the sitting at the serving line. */
  opensAt: string;
  closesAt: string;
}

/**
 * A camper served at a sitting. The document id is deterministic —
 * `${sittingId}_${registrationId}` — so a replayed offline scan or two
 * serving lines scanning at once can never produce a second helping.
 * Written with create(), never set(): the collision IS the "already served"
 * answer.
 */
export interface CampMealScan {
  id: string;
  campId: string;
  sittingId: string;
  date: string;
  slot: CampMealSlot;
  registrationId: string;
  /** Denormalized so the register renders without joins. */
  camperName: string;
  camperGender: CampGender | null;
  /** What the kitchen must know at the moment of serving. */
  dietaryPreference: string | null;
  allergies: string | null;
  servedAt: Date;
  servedBy: string;
  servedByName: string;
  /**
   * True when the camper was neither paid nor sponsored at serving time.
   * Recorded for the manager — never a reason to refuse food.
   */
  paymentFlagged: boolean;
  /** True when the scan was taken offline and synced later. */
  queuedOffline: boolean;
}

// ─── Access Control ───

export type AccessLevel = "edit" | "view" | "none";

/** A page key maps to the permission each role has for that page */
export type PagePermissions = Record<string, Record<UserRole, AccessLevel>>;

/** Minimum role required for each feature action */
export type FeatureMinRoles = Record<string, UserRole>;

/** A department-based access rule that grants a feature to users in a specific department */
export interface DepartmentAccessRule {
  featureKey: string;
  departmentName: string;
  /** true = user must lead this dept (leadsDepartmentIds), false = membership is enough (departmentIds) */
  requiresLeadership: boolean;
  /** If non-empty, only these roles get department-based access. Empty = any role with the membership qualifies. */
  allowedRoles: UserRole[];
}

export interface AccessControlConfig {
  pagePermissions: PagePermissions;
  featureMinRoles?: FeatureMinRoles;
  departmentAccessRules?: DepartmentAccessRule[];
  updatedAt: Date;
  updatedBy: string;
}

/** Metadata about a configurable page */
export interface PageDefinition {
  key: string;
  label: string;
  description: string;
  route: string;
  /** Roles that can never lose access (e.g. SUPER_ADMIN always has edit) */
  lockedRoles?: Partial<Record<UserRole, AccessLevel>>;
}

/** Metadata about a configurable feature permission */
export interface FeatureDefinition {
  key: string;
  label: string;
  description: string;
  category: string;
  /** If set, the minimum role cannot be lowered below this */
  lockedMinRole?: UserRole;
  /** Whether this feature supports department-based access rules */
  supportsDepartmentRules: boolean;
}

// ─── Fundraising / Braai ───

export type BraaiPhase = "PREPARATION" | "EVENT_DAY";

/** A planned Sunday fundraising braai. */
export interface BraaiEvent {
  id: string;
  title: string;
  /** Date of the braai (event day). */
  eventDate: Date;
  venue: string | null;
  notes: string | null;
  createdBy: string;
  createdByName: string;
  isArchived: boolean;
  createdAt: Date;
  updatedAt: Date;
}

/** One responsibility on the braai roster assigned to a Fundraising team member. */
export interface BraaiAssignment {
  id: string;
  braaiEventId: string;
  /** Stable key for the responsibility (matches BRAAI_RESPONSIBILITIES). */
  responsibilityKey: string;
  responsibilityName: string;
  phase: BraaiPhase;
  userId: string;
  userName: string;
  userEmail: string;
  userPhone: string | null;
  status: AssignmentStatus;
  emailSent: boolean;
  emailSentAt: Date | null;
  confirmedAt: Date | null;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
}

// ─── Fundraising / Orders (Potter's Shockers) ───

export type FundraisingPaymentStatus = "UNPAID" | "PAID";

export type FundraisingPaymentMethod = "momo" | "cash";

export type FundraisingPreparationStatus =
  | "PENDING"
  | "IN_PREP"
  | "READY"
  | "COLLECTED";

export type FundraisingPickupTimeOption =
  | "after_1st"
  | "after_2nd"
  | "lunch_hour"
  | "custom";

export type FundraisingOrderSource = "buyer" | "member";

export interface FundraisingMenuItemDef {
  /** Stable key (also used as Firestore field key for itemPrices). */
  key: string;
  name: string;
  description: string;
  emoji: string;
  /**
   * Optional URL of a photo to show instead of the emoji. Defaults to a
   * convention path under /images/fundraising/{key}.jpg — the file just
   * needs to exist; if not, the UI falls back to the emoji at runtime.
   */
  imagePath: string;
  defaultPrice: number;
}

export interface FundraisingMenuItem {
  key: string;
  name: string;
  description: string;
  emoji: string;
  imagePath: string;
  price: number;
  /**
   * Whether the item is currently available for sale. The public order
   * page only shows enabled items; the manage settings page shows them
   * all so the Fundraising lead can toggle availability.
   */
  enabled: boolean;
}

export interface FundraisingMenuConfig {
  items: FundraisingMenuItem[];
  momoNumber: string;
  currency: string;
  campaignName: string;
}

export interface FundraisingOrderItem {
  itemKey: string;
  name: string;
  unitPrice: number;
  qty: number;
  subtotal: number;
}

export interface FundraisingOrder {
  id: string;
  orderNumber: string;
  braaiEventId: string;
  braaiEventTitle: string;
  braaiEventDate: Date | null;
  customerName: string;
  customerPhone: string;
  pickupTime: FundraisingPickupTimeOption;
  /** HH:mm string when pickupTime === "custom". */
  customPickupTime: string | null;
  notes: string | null;
  items: FundraisingOrderItem[];
  total: number;
  currency: string;
  paymentStatus: FundraisingPaymentStatus;
  paymentMethod: FundraisingPaymentMethod | null;
  paidAt: Date | null;
  paidBy: string | null;
  paidByName: string | null;
  preparationStatus: FundraisingPreparationStatus;
  preparationUpdatedAt: Date;
  preparationUpdatedBy: string | null;
  preparationUpdatedByName: string | null;
  /** "buyer" = self-serve public form; "member" = entered by a signed-in member. */
  submittedBy: FundraisingOrderSource;
  submittedByUserId: string | null;
  isArchived: boolean;
  createdAt: Date;
  updatedAt: Date;
}
