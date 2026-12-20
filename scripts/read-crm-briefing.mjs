// Run from the linked operational workspace. Fixed query, read-only summary.
// No auth/session impersonation, free-text fields, raw CRM reads, or credential output.
import { execFileSync } from 'node:child_process';
import { z } from 'zod';
const query = `select r.company,
  to_char(r.generated_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as generated_at,
  to_char(r.source_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as source_at,
  r.summary
from rutherford_crm.day_runs r
where rutherford_crm.day_owner(r.company) is not null
  and r.generated_at > now()-interval '75 minutes'
  and (r.generated_at at time zone 'Europe/Paris')::date=(now() at time zone 'Europe/Paris')::date
  and r.source_at >= r.generated_at-interval '75 minutes'
order by r.company`;
const row = z.object({
  company: z.enum(['R', 'V']),
  generated_at: z.iso.datetime({ offset: true }),
  source_at: z.iso.datetime({ offset: true }),
  summary: z
    .array(
      z.object({
        agent: z.enum(['sales', 'network', 'campaigns']),
        deal: z.number().int().positive(),
        priority: z.union([z.literal(1), z.literal(2), z.literal(3)]),
        topic: z.enum([
          'order',
          'validation',
          'offer',
          'negotiation',
          'project',
          'group',
          'roles',
          'partner',
          'review',
          'draft',
        ]),
        days: z.number().int().nonnegative().nullable(),
        guided: z.boolean(),
      }),
    )
    .max(75),
});
try {
  if (process.argv.length !== 2) throw Error();
  const raw = execFileSync('supabase', ['db', 'query', '--linked', '-o', 'json', query], {
    encoding: 'utf8',
    timeout: 30000,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const rows = z.array(row).max(2).parse(JSON.parse(raw).rows);
  if (!rows.length) throw Error();
  const output = rows.map(({ company, generated_at, source_at, summary }) => ({
    company,
    generated_at,
    source_at,
    agents: Object.fromEntries(
      ['sales', 'network', 'campaigns'].map((key) => {
        const tasks = summary.filter((i) => i.agent === key);
        // Keep the leading check and show other topics even if one queue fills the first five.
        const first = tasks.filter((task, i) => tasks.findIndex((t) => t.topic === task.topic) === i);
        const sample = first.concat(tasks.filter((task) => !first.includes(task))).slice(0, 5);
        return [key, { listed: tasks.length, sample }];
      }),
    ),
  }));
  console.log(JSON.stringify(output));
} catch {
  console.error('Bilan privé absent, trop ancien ou inaccessible. Consulter Ma journée dans le CRM.');
  process.exitCode = 1;
}
