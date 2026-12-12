export interface ParsedStudentSeedRow {
  reg_no: string;
  full_name: string;
  is_eligible: boolean;
}

export function parseStudentSeedCsv(csvText: string): ParsedStudentSeedRow[];
