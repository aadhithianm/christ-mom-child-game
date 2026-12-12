export interface AssignmentPair {
  momStudentId: string;
  childStudentId: string;
}

export interface CycleValidationResult {
  valid: boolean;
  failureReason: string | null;
}

function cryptoRandomInt(maxExclusive: number): number {
  const array = new Uint32Array(1);
  crypto.getRandomValues(array);
  return (array.at(0) ?? 0) % maxExclusive;
}

export function generateCircularAssignments(participantIds: readonly string[]): AssignmentPair[] {
  const uniqueIds = Array.from(new Set(participantIds.map((id) => id.trim()).filter(Boolean)));
  if (uniqueIds.length < 2) {
    throw new Error('At least two unique participants are required for circular assignment.');
  }

  const shuffled = [...uniqueIds];
  for (let i = shuffled.length - 1; i > 0; i -= 1) {
    const j = cryptoRandomInt(i + 1);
    const current = shuffled[i];
    shuffled[i] = shuffled[j];
    shuffled[j] = current;
  }

  return shuffled.map((momId, idx) => ({
    momStudentId: momId,
    childStudentId: shuffled[(idx + 1) % shuffled.length],
  }));
}

export function validateCircularAssignments(
  participantIds: readonly string[],
  assignments: readonly AssignmentPair[],
): CycleValidationResult {
  const expectedSet = new Set(participantIds.map((id) => id.trim()).filter(Boolean));
  if (expectedSet.size < 2) {
    return { valid: false, failureReason: 'MINIMUM_TWO_PARTICIPANTS_REQUIRED' };
  }

  if (assignments.length !== expectedSet.size) {
    return { valid: false, failureReason: 'PARTICIPANT_COUNT_MISMATCH' };
  }

  const momMap = new Map<string, string>();
  const childSet = new Set<string>();

  for (const pair of assignments) {
    if (pair.momStudentId === pair.childStudentId) {
      return { valid: false, failureReason: 'SELF_ASSIGNMENT_DETECTED' };
    }
    if (!expectedSet.has(pair.momStudentId) || !expectedSet.has(pair.childStudentId)) {
      return { valid: false, failureReason: 'INELIGIBLE_PARTICIPANT_IN_DRAW' };
    }
    if (momMap.has(pair.momStudentId) || childSet.has(pair.childStudentId)) {
      return { valid: false, failureReason: 'DUPLICATE_ASSIGNMENT_DEGREE' };
    }
    momMap.set(pair.momStudentId, pair.childStudentId);
    childSet.add(pair.childStudentId);
  }

  const start = assignments[0]?.momStudentId;
  if (!start) {
    return { valid: false, failureReason: 'EMPTY_ASSIGNMENTS' };
  }

  const visited = new Set<string>();
  let curr: string | undefined = start;

  while (visited.size < expectedSet.size) {
    if (!curr || visited.has(curr)) {
      return { valid: false, failureReason: 'DISJOINT_SUBCYCLE_DETECTED' };
    }
    visited.add(curr);
    curr = momMap.get(curr);
  }

  if (curr !== start) {
    return { valid: false, failureReason: 'CYCLE_DID_NOT_CLOSE' };
  }

  return { valid: true, failureReason: null };
}

export function spliceWithdrawnParticipant(
  assignments: readonly AssignmentPair[],
  withdrawnStudentId: string,
): AssignmentPair[] {
  if (assignments.length < 3) {
    throw new Error('Cannot withdraw when fewer than three participants are in the cycle.');
  }

  const incoming = assignments.find((pair) => pair.childStudentId === withdrawnStudentId);
  const outgoing = assignments.find((pair) => pair.momStudentId === withdrawnStudentId);

  if (!incoming || !outgoing || incoming.momStudentId === outgoing.childStudentId) {
    throw new Error('Participant does not belong to a valid cycle of length >= 3.');
  }

  const remaining = assignments.filter(
    (pair) =>
      pair.momStudentId !== withdrawnStudentId && pair.childStudentId !== withdrawnStudentId,
  );

  remaining.push({
    momStudentId: incoming.momStudentId,
    childStudentId: outgoing.childStudentId,
  });

  return remaining;
}
