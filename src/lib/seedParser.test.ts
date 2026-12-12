import { describe, expect, it } from 'vitest';
import { parseStudentSeedCsv } from '../../scripts/seed-parser.mjs';

describe('parseStudentSeedCsv', () => {
  it('parses Register Number, Name, and eligibility from Notes while ignoring CSV Email', () => {
    const syntheticCsv = [
      'S.No,PIN,Register Number,Name,Email,,Notes',
      '1,101,26pca001,Aarav Sharma,old@ignored.edu,,',
      '2,102,26PCA002,"Krishnan, Meera",,,',
      '3,103,26PCA003,Rohan Verma,,,Ineligible - withdrawn',
      '4,104,,,,',
    ].join('\n');

    const rows = parseStudentSeedCsv(syntheticCsv);

    expect(rows).toEqual([
      { reg_no: '26PCA001', full_name: 'Aarav Sharma', is_eligible: true },
      { reg_no: '26PCA002', full_name: 'Krishnan, Meera', is_eligible: true },
      { reg_no: '26PCA003', full_name: 'Rohan Verma', is_eligible: false },
    ]);
  });
});
