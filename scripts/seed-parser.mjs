const INELIGIBLE_PATTERN = /\b(ineligible|excluded|dropped|withdrawn|inactive|no)\b/i;

function parseCsvLine(line) {
  const fields = [];
  let current = '';
  let inQuotes = false;

  for (let index = 0; index < line.length; index += 1) {
    const ch = line[index];

    if (inQuotes) {
      if (ch === '"' && line[index + 1] === '"') {
        current += '"';
        index += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      fields.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }

  fields.push(current.trim());
  return fields;
}

/**
 * Parse student seed CSV rows into `{ reg_no, full_name, is_eligible }`.
 * Intentionally ignores any `Email` column so students supply their own email at registration.
 */
export function parseStudentSeedCsv(csvText) {
  const lines = csvText
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .filter((line) => line.trim() !== '');

  if (lines.length < 2) {
    return [];
  }

  const headers = parseCsvLine(lines[0]).map((header) => header.toLowerCase());
  const regNoIndex = headers.findIndex(
    (h) => h === 'register number' || h === 'reg_no' || h === 'reg no',
  );
  const nameIndex = headers.findIndex(
    (h) => h === 'name' || h === 'full_name' || h === 'full name',
  );
  const notesIndex = headers.findIndex(
    (h) => h === 'notes' || h === 'eligible' || h === 'is_eligible',
  );

  if (regNoIndex === -1 || nameIndex === -1) {
    throw new Error('CSV must include "Register Number" and "Name" columns.');
  }

  const deduped = new Map();

  for (let rowIndex = 1; rowIndex < lines.length; rowIndex += 1) {
    const cols = parseCsvLine(lines[rowIndex]);
    const rawRegNo = (cols[regNoIndex] ?? '').trim().toUpperCase();
    const rawName = (cols[nameIndex] ?? '').trim();
    const rawNotes = notesIndex >= 0 ? (cols[notesIndex] ?? '').trim() : '';

    if (!rawRegNo || !rawName) {
      continue;
    }

    const isEligible = rawNotes === '' ? true : !INELIGIBLE_PATTERN.test(rawNotes);

    deduped.set(rawRegNo, {
      reg_no: rawRegNo,
      full_name: rawName,
      is_eligible: isEligible,
    });
  }

  return Array.from(deduped.values());
}
