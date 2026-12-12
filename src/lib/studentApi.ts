import { maskEmail } from './registrationApi';
import { getSupabaseClient } from './supabaseClient';

export interface StudentProfile {
  studentId: string;
  regNo: string;
  fullName: string;
  email: string;
  maskedEmail: string;
  isLocked: boolean;
  emailVerified: boolean;
  emailVerifiedAt: string | null;
  registeredAt: string;
  eventName: string;
  registrationOpen: boolean;
  participantsFrozen: boolean;
  assignmentsLocked: boolean;
  revealAtUtc: string | null;
  timezone: string;
  revealActivatedAt: string | null;
}

export interface CountdownBreakdown {
  days: string;
  hours: string;
  minutes: string;
  hasTarget: boolean;
  targetReached: boolean;
}

export async function fetchMyStudentProfile(): Promise<StudentProfile | null> {
  const client = getSupabaseClient();
  if (!client) {
    return null;
  }

  const rpcResult = (await client.rpc('get_my_student_profile')) as {
    data: unknown;
    error: unknown;
  };

  if (rpcResult.error || !Array.isArray(rpcResult.data) || rpcResult.data.length === 0) {
    return null;
  }

  const row = rpcResult.data[0] as {
    student_id: string;
    reg_no: string;
    full_name: string;
    email: string;
    is_locked: boolean;
    email_verified: boolean;
    email_verified_at: string | null;
    registered_at: string;
    event_name: string;
    registration_open: boolean;
    participants_frozen: boolean;
    assignments_locked: boolean;
    reveal_at_utc: string | null;
    timezone: string;
    reveal_activated_at: string | null;
  };

  return {
    studentId: row.student_id,
    regNo: row.reg_no,
    fullName: row.full_name,
    email: row.email,
    maskedEmail: maskEmail(row.email),
    isLocked: row.is_locked,
    emailVerified: row.email_verified,
    emailVerifiedAt: row.email_verified_at,
    registeredAt: row.registered_at,
    eventName: row.event_name,
    registrationOpen: row.registration_open,
    participantsFrozen: row.participants_frozen,
    assignmentsLocked: row.assignments_locked,
    revealAtUtc: row.reveal_at_utc,
    timezone: row.timezone,
    revealActivatedAt: row.reveal_activated_at,
  };
}

export function computeInformationalCountdown(
  revealAtUtc: string | null,
  nowMs = Date.now(),
): CountdownBreakdown {
  if (!revealAtUtc) {
    return {
      days: '--',
      hours: '--',
      minutes: '--',
      hasTarget: false,
      targetReached: false,
    };
  }

  const targetMs = Date.parse(revealAtUtc);
  if (Number.isNaN(targetMs)) {
    return {
      days: '--',
      hours: '--',
      minutes: '--',
      hasTarget: false,
      targetReached: false,
    };
  }

  const remainingMs = targetMs - nowMs;
  if (remainingMs <= 0) {
    return {
      days: '00',
      hours: '00',
      minutes: '00',
      hasTarget: true,
      targetReached: true,
    };
  }

  const totalMinutes = Math.floor(remainingMs / 60_000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;

  return {
    days: String(days).padStart(2, '0'),
    hours: String(hours).padStart(2, '0'),
    minutes: String(minutes).padStart(2, '0'),
    hasTarget: true,
    targetReached: false,
  };
}

export interface AssignedChildResult {
  childName: string;
  childRegNo: string;
  revealActivatedAt: string;
  eventName: string;
  timezone: string;
}

export async function fetchMyAssignedChild(): Promise<AssignedChildResult | null> {
  const client = getSupabaseClient();
  if (!client) {
    return null;
  }

  const rpcResult = (await client.rpc('get_my_child')) as {
    data: unknown;
    error: { message: string } | null;
  };

  if (rpcResult.error || !Array.isArray(rpcResult.data) || rpcResult.data.length === 0) {
    return null;
  }

  const row = rpcResult.data[0] as {
    child_name: string;
    child_reg_no: string;
    reveal_activated_at: string;
    event_name: string;
    timezone: string;
  };

  return {
    childName: row.child_name,
    childRegNo: row.child_reg_no,
    revealActivatedAt: row.reveal_activated_at,
    eventName: row.event_name,
    timezone: row.timezone,
  };
}
