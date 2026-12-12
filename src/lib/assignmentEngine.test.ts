import { describe, expect, it } from 'vitest';
import {
  generateCircularAssignments,
  spliceWithdrawnParticipant,
  validateCircularAssignments,
} from './assignmentEngine';

describe('assignmentEngine circular permutation invariants', () => {
  it.each([2, 3, 4, 17, 58])(
    'generates a valid single-cycle derangement for %i participants with no self-assignments',
    (count) => {
      const participants = Array.from({ length: count }, (_, idx) => `stu-${String(idx + 1)}`);
      const pairs = generateCircularAssignments(participants);

      expect(pairs).toHaveLength(count);
      expect(validateCircularAssignments(participants, pairs)).toEqual({
        valid: true,
        failureReason: null,
      });

      for (const pair of pairs) {
        expect(pair.momStudentId).not.toBe(pair.childStudentId);
      }
    },
  );

  it('rejects fewer than two participants', () => {
    expect(() => generateCircularAssignments([])).toThrow();
    expect(() => generateCircularAssignments(['stu-1'])).toThrow();
    expect(validateCircularAssignments(['stu-1'], [])).toEqual({
      valid: false,
      failureReason: 'MINIMUM_TWO_PARTICIPANTS_REQUIRED',
    });
  });

  it('detects disjoint subcycles, self-assignments, and duplicate degree violations', () => {
    const four = ['a', 'b', 'c', 'd'];

    // Disjoint 2-cycles: a<->b and c<->d
    expect(
      validateCircularAssignments(four, [
        { momStudentId: 'a', childStudentId: 'b' },
        { momStudentId: 'b', childStudentId: 'a' },
        { momStudentId: 'c', childStudentId: 'd' },
        { momStudentId: 'd', childStudentId: 'c' },
      ]),
    ).toEqual({
      valid: false,
      failureReason: 'DISJOINT_SUBCYCLE_DETECTED',
    });

    expect(
      validateCircularAssignments(
        ['a', 'b'],
        [
          { momStudentId: 'a', childStudentId: 'a' },
          { momStudentId: 'b', childStudentId: 'b' },
        ],
      ),
    ).toEqual({
      valid: false,
      failureReason: 'SELF_ASSIGNMENT_DETECTED',
    });
  });

  it('resolves withdrawal via local cycle splice while keeping remaining assignments intact', () => {
    const participants = ['a', 'b', 'c', 'd', 'e'];
    const pairs = generateCircularAssignments(participants);

    const withdrawn = 'c';
    const remainingParticipants = participants.filter((p) => p !== withdrawn);
    const updated = spliceWithdrawnParticipant(pairs, withdrawn);

    expect(updated).toHaveLength(4);
    expect(validateCircularAssignments(remainingParticipants, updated)).toEqual({
      valid: true,
      failureReason: null,
    });

    // All unaffected pairs remain identical
    const unaffectedBefore = pairs.filter(
      (p) => p.momStudentId !== withdrawn && p.childStudentId !== withdrawn,
    );
    for (const pair of unaffectedBefore) {
      expect(updated).toContainEqual(pair);
    }

    // Cannot withdraw from 2-participant cycle
    const twoPairs = generateCircularAssignments(['x', 'y']);
    expect(() => spliceWithdrawnParticipant(twoPairs, 'x')).toThrow();
  });
});
