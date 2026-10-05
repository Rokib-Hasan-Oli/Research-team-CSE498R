// Finds where a member's week depends on, or involves, other members, using the
// "M1".."M4" references in the workbook (hand-offs, "with M3", "message M2 and M3", "M1's videos" …).
import { plain } from './text.js';
import { getWeek, MEMBERS } from './workbook.js';

const REF = /\bM([1-4])\b/g;

const refsIn = (text) => [...new Set([...text.matchAll(REF)].map((m) => `m${m[1]}`))];
const sentences = (text) => text.split(/(?<=\.)\s+/).filter(Boolean);

const OWN_FIELDS = [
  ['title', 'Task'],
  ['goal', 'Goal'],
  ['timePlan', 'Time plan'],
  ['expected', 'Expected'],
  ['tips', 'Tip'],
  ['warnings', 'Warning'],
  ['github', 'GitHub'],
];

function textsOf(week) {
  const out = [];
  for (const [field, label] of OWN_FIELDS) {
    const v = week[field];
    for (const html of Array.isArray(v) ? v : v ? [v] : []) out.push({ label, text: plain(html) });
  }
  week.steps.forEach((s, i) => out.push({ label: `Step ${i + 1}`, text: plain(s.html), stepId: s.id }));
  return out;
}

/**
 * Returns [{ member, items: [{ kind, label, text, stepId? }] }] for every teammate this week touches.
 * kind: 'give' (you hand something over) · 'receive' (you wait for them)
 *       'together' (your task mentions them) · 'needs-you' (their task mentions you)
 */
export function connectionsFor(memberKey, weekNum) {
  const me = memberKey.toUpperCase();
  const byMember = new Map();
  const add = (member, item) => {
    if (member === memberKey) return;
    if (!byMember.has(member)) byMember.set(member, []);
    const list = byMember.get(member);
    if (!list.some((x) => x.kind === item.kind && x.text === item.text)) list.push(item);
  };

  const mine = getWeek(memberKey, weekNum);
  if (!mine) return [];

  // My hand-off: "Give M2 and M3 …" = give; "Needs dataset v1 from M1" = receive.
  if (mine.handoff) {
    for (const s of sentences(plain(mine.handoff))) {
      const from = s.match(/from M([1-4])/);
      for (const ref of refsIn(s)) {
        add(ref, { kind: from && `m${from[1]}` === ref ? 'receive' : 'give', label: 'Hand-off', text: s });
      }
    }
  }

  for (const t of textsOf(mine)) {
    for (const ref of refsIn(t.text)) add(ref, { kind: 'together', ...t });
  }

  for (const other of MEMBERS) {
    if (other.key === memberKey) continue;
    const w = getWeek(other.key, weekNum);
    if (!w) continue;
    if (w.handoff) {
      for (const s of sentences(plain(w.handoff))) {
        if (!refsIn(s).includes(memberKey)) continue;
        // "Needs X from <me>" means they wait for me; otherwise they give something to me.
        const kind = new RegExp(`from ${me}\\b`).test(s) ? 'give' : 'receive';
        add(other.key, { kind, label: 'Their hand-off', text: s });
      }
    }
    for (const t of textsOf(w)) {
      if (refsIn(t.text).includes(memberKey)) add(other.key, { kind: 'needs-you', label: `Their ${t.label.toLowerCase()}`, text: t.text });
    }
  }

  const order = { give: 0, receive: 1, together: 2, 'needs-you': 3 };
  return [...byMember.entries()]
    .map(([member, items]) => ({ member, items: items.sort((a, b) => order[a.kind] - order[b.kind]) }))
    .sort((a, b) => a.member.localeCompare(b.member));
}

export const KIND_LABEL = {
  give: 'You give',
  receive: 'You receive',
  together: 'Work together',
  'needs-you': 'They need you',
};
