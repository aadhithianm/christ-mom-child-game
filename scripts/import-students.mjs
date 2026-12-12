import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createClient } from '@supabase/supabase-js';
import { parseStudentSeedCsv } from './seed-parser.mjs';

const csvPathArg = process.argv[2];
const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!csvPathArg) {
  console.error('Usage: node scripts/import-students.mjs <path-to-students.csv>');
  process.exit(1);
}

if (!supabaseUrl || !serviceRoleKey) {
  console.error(
    'Missing SUPABASE_URL (or VITE_SUPABASE_URL) and SUPABASE_SERVICE_ROLE_KEY environment variables.',
  );
  process.exit(1);
}

const resolvedPath = resolve(process.cwd(), csvPathArg);
const csvText = readFileSync(resolvedPath, 'utf8');
const students = parseStudentSeedCsv(csvText);

if (students.length === 0) {
  console.error('No valid student rows found in CSV.');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const { error } = await supabase.from('students').upsert(students, {
  onConflict: 'reg_no',
});

if (error) {
  console.error('Failed to import students:', error.message);
  process.exit(1);
}

console.log(`Imported ${students.length} student seed rows cleanly.`);
