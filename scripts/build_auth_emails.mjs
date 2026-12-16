// Writes the Supabase account emails from the same design as every other EveryPrint email.
// Run: node --experimental-strip-types scripts/build_auth_emails.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
const { AUTH_EMAILS } = await import('../supabase/functions/api/emails.ts');
const dir = new URL('../supabase/email-templates/', import.meta.url);
mkdirSync(dir, { recursive: true });
let subjects = '';
for (const [k, t] of Object.entries(AUTH_EMAILS)) {
  writeFileSync(new URL(`${k.replace(/_/g, '-')}.html`, dir), t.html);
  subjects += `${k.replace(/_/g, '-')}: ${t.subject}\n`;
}
writeFileSync(new URL('SUBJECTS.txt', dir), subjects);
console.log('Wrote', Object.keys(AUTH_EMAILS).length, 'templates');
