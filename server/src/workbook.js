import { readFileSync } from 'node:fs';

export const workbook = JSON.parse(
  readFileSync(new URL('../../shared/workbook.json', import.meta.url), 'utf8'),
);

/** Team-wide "Before the final presentation" checklist ids (fin-1 ...). */
export const finalIds = new Set(workbook.final.checklist.map((c) => c.id));
export const TEAM_ID = 'team';
