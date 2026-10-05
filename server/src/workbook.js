import { readFileSync } from 'node:fs';

export const workbook = JSON.parse(
  readFileSync(new URL('../../shared/workbook.json', import.meta.url), 'utf8'),
);

/** stepId -> { member, week } */
export const stepIndex = new Map();
for (const m of workbook.members) {
  for (const w of m.weeks) {
    for (const s of w.steps) stepIndex.set(s.id, { member: m.key, week: w.week });
  }
}

/** Team-wide "Before the final presentation" checklist ids (fin-1 ...). */
export const finalIds = new Set(workbook.final.checklist.map((c) => c.id));
export const TEAM_ID = 'team';
