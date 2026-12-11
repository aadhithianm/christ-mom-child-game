/**
 * Non-production Phase 02 fixtures for route compositions and visual review.
 *
 * Security & privacy invariant:
 * - Zero secrets, tokens, or real student records.
 * - Zero Mom-to-child assignment mappings anywhere in this module.
 * - Student reveal preview contains only a single sample child record for the
 *   authenticated student preview state.
 */

export const NON_PRODUCTION_FIXTURE_NOTICE =
  'Non-production Phase 02 preview using sample fixture data. Backend authentication, verification, and reveal RPCs will be connected in later phases.';

export type LandingEventPhase =
  'before_registration' | 'registration_closed' | 'before_reveal' | 'after_reveal';

export interface LandingStateCopy {
  phase: LandingEventPhase;
  label: string;
  headline: string;
  subheadline: string;
  statusLabel: string;
  statusTone: 'neutral' | 'success' | 'warning' | 'error' | 'accent';
  ctaLabel: string;
  ctaTo: string;
  santaMessage: string;
}

export const LANDING_STATES: Record<LandingEventPhase, LandingStateCopy> = {
  before_registration: {
    phase: 'before_registration',
    label: 'Registration Open',
    headline: 'A Little Christmas Magic Is Waiting',
    subheadline:
      'Enter your registration number and email to join the private holiday gift exchange. Your Christmas Child remains a secret until the official reveal.',
    statusLabel: 'Registration Open',
    statusTone: 'success',
    ctaLabel: 'Find Your Christmas Child',
    ctaTo: '/register',
    santaMessage: 'Ho Ho Ho! A little Christmas magic is waiting.',
  },
  registration_closed: {
    phase: 'registration_closed',
    label: 'Registration Closed',
    headline: 'The Secret Is Being Prepared',
    subheadline:
      'Participant registration has closed while the verified roster is prepared for the one-to-one holiday draw.',
    statusLabel: 'Registration Closed',
    statusTone: 'warning',
    ctaLabel: 'Check Your Status',
    ctaTo: '/dashboard',
    santaMessage: 'Every name on the nice list is being checked twice.',
  },
  before_reveal: {
    phase: 'before_reveal',
    label: 'Before Reveal',
    headline: 'Your Surprise Is Almost Here',
    subheadline:
      'Assignments are validated and locked. Watch the countdown on your dashboard and keep an eye on your inbox when reveal opens.',
    statusLabel: 'Reveal Scheduled',
    statusTone: 'accent',
    ctaLabel: 'View Reveal Countdown',
    ctaTo: '/dashboard',
    santaMessage: 'Your surprise is being prepared.',
  },
  after_reveal: {
    phase: 'after_reveal',
    label: 'After Reveal',
    headline: 'The Wait Is Over!',
    subheadline:
      'The official reveal is now active. Sign in to unwrap your assigned Christmas Child and prepare for the gift exchange.',
    statusLabel: 'Reveal Active',
    statusTone: 'success',
    ctaLabel: 'Open Your Gift',
    ctaTo: '/reveal',
    santaMessage: 'Your Christmas Child is waiting!',
  },
};

export interface EventConfigFixture {
  eventName: string;
  timezone: string;
  revealAtUtc: string;
  revealAtLocalDisplay: string;
  registrationCloseDisplay: string;
  exchangeDateDisplay: string;
  exchangeLocation: string;
}

export const EVENT_CONFIG_FIXTURE: EventConfigFixture = {
  eventName: 'Winter Campus Gift Exchange 2026',
  timezone: 'Asia/Kolkata',
  revealAtUtc: '2026-12-20T12:30:00Z',
  revealAtLocalDisplay: '20 Dec 2026, 6:00 PM IST',
  registrationCloseDisplay: '15 Dec 2026, 8:00 PM IST',
  exchangeDateDisplay: '22 Dec 2026, 4:30 PM IST',
  exchangeLocation: 'Main Courtyard Pavilion',
};

export interface StudentSessionFixture {
  fullName: string;
  regNo: string;
  email: string;
  maskedEmail: string;
  verificationExpiresIn: string;
  resendCooldownSeconds: number;
}

export const STUDENT_SESSION_FIXTURE: StudentSessionFixture = {
  fullName: 'Ananya Nair',
  regNo: '24CS042',
  email: 'ananya.nair@campus.edu',
  maskedEmail: 'an***@campus.edu',
  verificationExpiresIn: '15 minutes',
  resendCooldownSeconds: 45,
};

export interface StudentAssignedChildFixture {
  childName: string;
  childRegNo: string;
  exchangeDateDisplay: string;
  exchangeLocation: string;
}

export const STUDENT_ASSIGNED_CHILD_FIXTURE: StudentAssignedChildFixture = {
  childName: 'Rohan Deshmukh',
  childRegNo: '24EC019',
  exchangeDateDisplay: EVENT_CONFIG_FIXTURE.exchangeDateDisplay,
  exchangeLocation: EVENT_CONFIG_FIXTURE.exchangeLocation,
};

export interface CountdownFixture {
  days: number;
  hours: number;
  minutes: number;
}

export const REVEAL_COUNTDOWN_FIXTURE: CountdownFixture = {
  days: 4,
  hours: 18,
  minutes: 24,
};

export interface AdminOverviewFixture {
  eligibleCount: number;
  registeredCount: number;
  verifiedCount: number;
  pendingVerificationCount: number;
  assignmentState: string;
  revealState: string;
  notificationsSent: number;
  notificationsPending: number;
  notificationsFailed: number;
}

export const ADMIN_OVERVIEW_FIXTURE: AdminOverviewFixture = {
  eligibleCount: 148,
  registeredCount: 132,
  verifiedCount: 124,
  pendingVerificationCount: 8,
  assignmentState: 'Locked & Validated',
  revealState: 'Scheduled',
  notificationsSent: 118,
  notificationsPending: 4,
  notificationsFailed: 2,
};

export interface AdminStudentRecord {
  id: string;
  regNo: string;
  fullName: string;
  email: string | null;
  pendingEmail: string | null;
  isEligible: boolean;
  registrationStatus: 'Registered' | 'Unregistered';
  verificationStatus: 'Verified' | 'Pending' | 'Not started';
  updatedAtDisplay: string;
}

export const ADMIN_STUDENTS_FIXTURE: readonly AdminStudentRecord[] = [
  {
    id: 'stu-01',
    regNo: '24CS011',
    fullName: 'Aarav Kulkarni',
    email: 'aarav.kulkarni@campus.edu',
    pendingEmail: null,
    isEligible: true,
    registrationStatus: 'Registered',
    verificationStatus: 'Verified',
    updatedAtDisplay: '12 Dec 2026, 10:14 AM IST',
  },
  {
    id: 'stu-02',
    regNo: '24EC019',
    fullName: 'Rohan Deshmukh',
    email: 'rohan.deshmukh@campus.edu',
    pendingEmail: null,
    isEligible: true,
    registrationStatus: 'Registered',
    verificationStatus: 'Verified',
    updatedAtDisplay: '12 Dec 2026, 10:32 AM IST',
  },
  {
    id: 'stu-03',
    regNo: '24CS042',
    fullName: 'Ananya Nair',
    email: 'ananya.nair@campus.edu',
    pendingEmail: null,
    isEligible: true,
    registrationStatus: 'Registered',
    verificationStatus: 'Verified',
    updatedAtDisplay: '12 Dec 2026, 11:05 AM IST',
  },
  {
    id: 'stu-04',
    regNo: '24ME008',
    fullName: 'Siddharth Menon',
    email: 'siddharth.m@campus.edu',
    pendingEmail: 's.menon24@campus.edu',
    isEligible: true,
    registrationStatus: 'Registered',
    verificationStatus: 'Pending',
    updatedAtDisplay: '13 Dec 2026, 2:40 PM IST',
  },
  {
    id: 'stu-05',
    regNo: '24EE027',
    fullName: 'Meera Krishnan',
    email: 'meera.krishnan@campus.edu',
    pendingEmail: null,
    isEligible: true,
    registrationStatus: 'Registered',
    verificationStatus: 'Verified',
    updatedAtDisplay: '13 Dec 2026, 4:18 PM IST',
  },
  {
    id: 'stu-06',
    regNo: '24BT014',
    fullName: 'Kabir Sharma',
    email: null,
    pendingEmail: null,
    isEligible: true,
    registrationStatus: 'Unregistered',
    verificationStatus: 'Not started',
    updatedAtDisplay: '10 Dec 2026, 9:00 AM IST',
  },
  {
    id: 'stu-07',
    regNo: '24CS063',
    fullName: 'Diya Chatterjee',
    email: 'diya.c@campus.edu',
    pendingEmail: null,
    isEligible: true,
    registrationStatus: 'Registered',
    verificationStatus: 'Verified',
    updatedAtDisplay: '13 Dec 2026, 5:45 PM IST',
  },
  {
    id: 'stu-08',
    regNo: '24CE031',
    fullName: 'Vikram Joshi',
    email: 'vikram.joshi@campus.edu',
    pendingEmail: null,
    isEligible: true,
    registrationStatus: 'Registered',
    verificationStatus: 'Pending',
    updatedAtDisplay: '14 Dec 2026, 9:12 AM IST',
  },
  {
    id: 'stu-09',
    regNo: '24EC052',
    fullName: 'Neha Verma',
    email: 'neha.verma@campus.edu',
    pendingEmail: null,
    isEligible: true,
    registrationStatus: 'Registered',
    verificationStatus: 'Verified',
    updatedAtDisplay: '14 Dec 2026, 11:30 AM IST',
  },
  {
    id: 'stu-10',
    regNo: '24ME044',
    fullName: 'Ishaan Gupta',
    email: null,
    pendingEmail: null,
    isEligible: false,
    registrationStatus: 'Unregistered',
    verificationStatus: 'Not started',
    updatedAtDisplay: '11 Dec 2026, 3:05 PM IST',
  },
  {
    id: 'stu-11',
    regNo: '24CS089',
    fullName: 'Priya Subramanian',
    email: 'priya.s@campus.edu',
    pendingEmail: null,
    isEligible: true,
    registrationStatus: 'Registered',
    verificationStatus: 'Verified',
    updatedAtDisplay: '14 Dec 2026, 1:55 PM IST',
  },
  {
    id: 'stu-12',
    regNo: '24BT039',
    fullName: 'Arjun Malhotra',
    email: 'arjun.m@campus.edu',
    pendingEmail: null,
    isEligible: true,
    registrationStatus: 'Registered',
    verificationStatus: 'Verified',
    updatedAtDisplay: '14 Dec 2026, 6:10 PM IST',
  },
];

export interface AdminAssignmentStatusFixture {
  participantCount: number;
  minimumRequired: number;
  participantsFrozen: boolean;
  frozenAtDisplay: string;
  drawGenerated: boolean;
  generatedAtDisplay: string;
  cycleValidated: boolean;
  validationSummary: string;
  assignmentsLocked: boolean;
  lockedAtDisplay: string;
}

export const ADMIN_ASSIGNMENT_STATUS_FIXTURE: AdminAssignmentStatusFixture = {
  participantCount: 124,
  minimumRequired: 2,
  participantsFrozen: true,
  frozenAtDisplay: '15 Dec 2026, 8:05 PM IST',
  drawGenerated: true,
  generatedAtDisplay: '15 Dec 2026, 8:12 PM IST',
  cycleValidated: true,
  validationSummary:
    'Single closed circular permutation verified: 124 unique givers, 124 unique recipients, 0 self-assignments.',
  assignmentsLocked: true,
  lockedAtDisplay: '15 Dec 2026, 8:18 PM IST',
};

export interface AdminNotificationRecord {
  id: string;
  regNo: string;
  studentName: string;
  recipientEmail: string;
  notificationType: 'Registration Confirmation' | 'Reveal Notification';
  status: 'Sent' | 'Pending' | 'Failed';
  attempts: number;
  providerMessageId: string | null;
  lastAttemptDisplay: string;
}

export const ADMIN_NOTIFICATIONS_FIXTURE: readonly AdminNotificationRecord[] = [
  {
    id: 'ntf-01',
    regNo: '24CS011',
    studentName: 'Aarav Kulkarni',
    recipientEmail: 'aarav.kulkarni@campus.edu',
    notificationType: 'Reveal Notification',
    status: 'Sent',
    attempts: 1,
    providerMessageId: 'msg_01J9X4K2A8',
    lastAttemptDisplay: '20 Dec 2026, 6:00 PM IST',
  },
  {
    id: 'ntf-02',
    regNo: '24EC019',
    studentName: 'Rohan Deshmukh',
    recipientEmail: 'rohan.deshmukh@campus.edu',
    notificationType: 'Reveal Notification',
    status: 'Sent',
    attempts: 1,
    providerMessageId: 'msg_01J9X4K3B1',
    lastAttemptDisplay: '20 Dec 2026, 6:00 PM IST',
  },
  {
    id: 'ntf-03',
    regNo: '24CS042',
    studentName: 'Ananya Nair',
    recipientEmail: 'ananya.nair@campus.edu',
    notificationType: 'Reveal Notification',
    status: 'Pending',
    attempts: 0,
    providerMessageId: null,
    lastAttemptDisplay: 'Queued',
  },
  {
    id: 'ntf-04',
    regNo: '24ME008',
    studentName: 'Siddharth Menon',
    recipientEmail: 'siddharth.m@campus.edu',
    notificationType: 'Registration Confirmation',
    status: 'Failed',
    attempts: 2,
    providerMessageId: null,
    lastAttemptDisplay: '13 Dec 2026, 2:44 PM IST',
  },
  {
    id: 'ntf-05',
    regNo: '24EE027',
    studentName: 'Meera Krishnan',
    recipientEmail: 'meera.krishnan@campus.edu',
    notificationType: 'Reveal Notification',
    status: 'Sent',
    attempts: 1,
    providerMessageId: 'msg_01J9X4K5C9',
    lastAttemptDisplay: '20 Dec 2026, 6:01 PM IST',
  },
  {
    id: 'ntf-06',
    regNo: '24CS063',
    studentName: 'Diya Chatterjee',
    recipientEmail: 'diya.c@campus.edu',
    notificationType: 'Reveal Notification',
    status: 'Failed',
    attempts: 1,
    providerMessageId: null,
    lastAttemptDisplay: '20 Dec 2026, 6:01 PM IST',
  },
  {
    id: 'ntf-07',
    regNo: '24EC052',
    studentName: 'Neha Verma',
    recipientEmail: 'neha.verma@campus.edu',
    notificationType: 'Reveal Notification',
    status: 'Pending',
    attempts: 0,
    providerMessageId: null,
    lastAttemptDisplay: 'Queued',
  },
  {
    id: 'ntf-08',
    regNo: '24CS089',
    studentName: 'Priya Subramanian',
    recipientEmail: 'priya.s@campus.edu',
    notificationType: 'Reveal Notification',
    status: 'Sent',
    attempts: 1,
    providerMessageId: 'msg_01J9X4K9D4',
    lastAttemptDisplay: '20 Dec 2026, 6:01 PM IST',
  },
];

export interface AdminAuditRecord {
  id: string;
  dateKey: string;
  timestampDisplay: string;
  actor: string;
  action:
    | 'ELIGIBILITY_UPDATED'
    | 'EMAIL_CORRECTION_REQUESTED'
    | 'PARTICIPANTS_FROZEN'
    | 'ASSIGNMENTS_GENERATED'
    | 'ASSIGNMENTS_LOCKED'
    | 'REVEAL_SCHEDULED';
  target: string;
  summary: string;
}

export const ADMIN_AUDIT_LOGS_FIXTURE: readonly AdminAuditRecord[] = [
  {
    id: 'aud-01',
    dateKey: '2026-12-15',
    timestampDisplay: '15 Dec 2026, 8:22 PM IST',
    actor: 'coord.lakshmi@campus.edu',
    action: 'REVEAL_SCHEDULED',
    target: 'Winter Campus Gift Exchange 2026',
    summary: 'Configured automatic reveal for 2026-12-20T12:30:00Z (Asia/Kolkata).',
  },
  {
    id: 'aud-02',
    dateKey: '2026-12-15',
    timestampDisplay: '15 Dec 2026, 8:18 PM IST',
    actor: 'coord.lakshmi@campus.edu',
    action: 'ASSIGNMENTS_LOCKED',
    target: 'Event Draw #2026',
    summary: 'Validated and locked circular draw across 124 verified eligible participants.',
  },
  {
    id: 'aud-03',
    dateKey: '2026-12-15',
    timestampDisplay: '15 Dec 2026, 8:12 PM IST',
    actor: 'coord.lakshmi@campus.edu',
    action: 'ASSIGNMENTS_GENERATED',
    target: 'Event Draw #2026',
    summary: 'Executed atomic derangement transaction for frozen participant roster.',
  },
  {
    id: 'aud-04',
    dateKey: '2026-12-15',
    timestampDisplay: '15 Dec 2026, 8:05 PM IST',
    actor: 'coord.lakshmi@campus.edu',
    action: 'PARTICIPANTS_FROZEN',
    target: 'Participant Roster',
    summary: 'Closed registration window and froze 124 verified participants.',
  },
  {
    id: 'aud-05',
    dateKey: '2026-12-13',
    timestampDisplay: '13 Dec 2026, 2:40 PM IST',
    actor: 'admin.karthik@campus.edu',
    action: 'EMAIL_CORRECTION_REQUESTED',
    target: '24ME008',
    summary: 'Queued pending email verification for updated address; prior email retained.',
  },
  {
    id: 'aud-06',
    dateKey: '2026-12-11',
    timestampDisplay: '11 Dec 2026, 3:05 PM IST',
    actor: 'admin.karthik@campus.edu',
    action: 'ELIGIBILITY_UPDATED',
    target: '24ME044',
    summary: 'Marked seed record ineligible following student withdrawal before draw.',
  },
];
