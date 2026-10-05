import wb from '../../../shared/workbook.json';

export const workbook = wb;
export const MEMBERS = wb.members;
export const MEMBER = Object.fromEntries(wb.members.map((m) => [m.key, m]));

export const SHORT = { m1: 'Data', m2: 'Detection', m3: 'OCR', m4: 'Integration' };
export const BRANCH = { m1: 'm1-data', m2: 'm2-detect', m3: 'm3-ocr', m4: 'm4-integration' };

export function getWeek(memberKey, week) {
  return MEMBER[memberKey]?.weeks.find((w) => w.week === Number(week)) || null;
}

export function stepCount(memberKey, week) {
  return getWeek(memberKey, week)?.steps.length || 0;
}

export function totalSteps(memberKey) {
  return MEMBER[memberKey]?.weeks.reduce((n, w) => n + w.steps.length, 0) || 0;
}

export const TOTAL_STEPS = MEMBERS.reduce((n, m) => n + totalSteps(m.key), 0);

export const HANDOFFS = MEMBERS.flatMap((m) =>
  m.weeks.filter((w) => w.handoff).map((w) => ({ member: m.key, week: w.week, html: w.handoff })),
).sort((a, b) => a.week - b.week || a.member.localeCompare(b.member));

export const FINAL_IDS = wb.final.checklist.map((c) => c.id);
