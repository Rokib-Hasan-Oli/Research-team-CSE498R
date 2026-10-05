import { weekElapsed, weekStatus } from '../../../shared/weeks.js';
import { dhakaHour, dhakaWeekday, fmtDeadline } from './time.js';
import { plain, shorten } from './text.js';
import { BRANCH } from './workbook.js';

/**
 * Personal suggestions for the "For you" tab.
 * Each item: { tone: 'ok' | 'info' | 'warn' | 'danger', text }
 */
export function suggestionsFor({
  week,
  stats,
  now,
  behindMates = [],
  teamAvg,
  carried = [],
  connections = [],
  mentions = [],
  nameOf = (m) => m.toUpperCase(),
}) {
  const n = week.week;
  const ws = weekStatus(n, now);
  const out = [];
  const remaining = stats.total - stats.done;
  const next = week.steps.findIndex((s) => !stats.doneMap[s.id]);

  for (const m of mentions.slice(0, 3)) {
    out.push({ tone: 'info', text: `${m.name} mentioned you in W${m.week} chat: “${shorten(m.text, 90)}”`, action: 'chat', week: m.week });
  }

  if (carried.length && ws === 'open') {
    const weeks = [...new Set(carried.map((c) => `W${c.week}`))].join(', ');
    out.push({ tone: 'danger', text: `${carried.length} unfinished step${carried.length > 1 ? 's' : ''} from ${weeks} ${carried.length > 1 ? 'are' : 'is'} at the top of your list. Finish them first, especially anything a teammate is waiting for.` });
  }

  if (ws !== 'closed') {
    for (const c of connections) {
      const receive = c.items.filter((i) => i.kind === 'receive');
      const give = c.items.filter((i) => i.kind === 'give');
      if (give.length) out.push({ tone: 'warn', text: `${nameOf(c.member)} is waiting for you: ${shorten(give[0].text, 110)}`, action: 'mention', member: c.member });
      if (receive.length) out.push({ tone: 'info', text: `You need something from ${nameOf(c.member)}: ${shorten(receive[0].text, 100)} If it is late, ask early.`, action: 'mention', member: c.member });
      if (!give.length && !receive.length) {
        out.push({ tone: 'info', text: `This week you work with ${nameOf(c.member)} on ${c.items.length} item${c.items.length > 1 ? 's' : ''}. Agree on details early in Weekly Chat.`, action: 'mention', member: c.member });
      }
    }
  }

  if (ws === 'upcoming') {
    out.push({ tone: 'info', text: `This week has not started yet. Read the goal and the papers early so you can start fast.` });
    return out;
  }

  if (remaining === 0) {
    out.push({ tone: 'ok', text: `All ${stats.total} steps are done. Great work!` });
    if (week.show[0]) out.push({ tone: 'info', text: `Prepare your Tuesday slide. Start with: ${shorten(plain(week.show[0]), 110)}` });
    if (behindMates.length) {
      out.push({ tone: 'info', text: `${behindMates.join(', ')} ${behindMates.length > 1 ? 'are' : 'is'} behind this week. Offer help in Weekly Chat.` });
    }
    return out;
  }

  if (ws === 'closed') {
    out.push({ tone: 'danger', text: `This week closed with ${remaining} step${remaining > 1 ? 's' : ''} unfinished. Finish them soon if a teammate depends on them.` });
    if (next >= 0) out.push({ tone: 'info', text: `First unfinished: step ${next + 1}: ${shorten(plain(week.steps[next].html), 110)}` });
    return out;
  }

  if (next >= 0) out.push({ tone: 'info', text: `Next up: step ${next + 1}: ${shorten(plain(week.steps[next].html), 120)}` });

  const pace = Math.round(weekElapsed(n, now) * 100);
  if (stats.pct + 15 < pace) {
    out.push({ tone: 'warn', text: `You are behind the pace: ${pace}% of the week has passed and you have done ${stats.pct}%. Pick the next step now.` });
  } else {
    out.push({ tone: 'ok', text: `You are on track (${stats.pct}% done, ${pace}% of the week passed).` });
  }

  const hoursLeft = (week.endAt - now) / 3600000;
  if (hoursLeft < 48) {
    out.push({ tone: 'danger', text: `Less than ${hoursLeft < 24 ? '1 day' : '2 days'} left and ${remaining} step${remaining > 1 ? 's' : ''} to go. Ask in Weekly Chat if anything blocks you.` });
  }

  if (stats.blocked) {
    out.push({ tone: 'danger', text: 'You are marked as blocked. Ask in Weekly Chat now. Blocked for more than one day? Tell the team leader.' });
  }

  if (teamAvg != null && stats.pct >= teamAvg + 20 && behindMates.length) {
    out.push({ tone: 'info', text: `You are ahead of the team average (${teamAvg}%). Maybe help ${behindMates[0]}.` });
  }

  if (dhakaWeekday(now) === 1 && dhakaHour(now) < 12) {
    out.push({ tone: 'warn', text: `Deadline today at 12:00 PM. Push to your branch ${BRANCH[week.member]} and open a Pull Request.` });
  }
  return out;
}

/**
 * Checklist for the 24-hour break after a week closes (report + faculty meeting).
 * Each item: { title, html?, items? (workbook HTML list) }
 */
export function breakInstructions(week, nextWeek, memberKey) {
  const branch = BRANCH[memberKey];
  return [
    {
      title: 'Get your weekly report ready',
      html: 'Write your part: <b>what I did</b> (3 bullets) · <b>my numbers</b> (a table or plot) · <b>one problem and how I fixed it</b> · <b>next week</b>. A failure with an explanation is fine.',
    },
    {
      title: 'Make your slide for the faculty meeting',
      html: 'One slide, about 2 minutes. Always show at least one new number or figure, and end with your questions for the supervisor.',
      items: week.show,
    },
    {
      title: 'Meet the faculty and give your update',
      html: 'Tuesday progress meeting. Tell the faculty:',
      items: week.faculty,
    },
    {
      title: 'Upload your work to GitHub',
      html: `Push to <code>${branch}</code>, open a Pull Request and add your slide to the shared deck.`,
      items: week.github,
    },
    {
      title: 'Team sync (15 minutes)',
      html: 'Meet the team in the evening, move cards on the board, and check every hand-off arrived.',
    },
    nextWeek && {
      title: `Read Week ${nextWeek.week}: ${plain(nextWeek.title)}`,
      html: `<b>Goal:</b> ${nextWeek.goal}${nextWeek.handoff ? `<br><b>Hand-off:</b> ${nextWeek.handoff}` : ''}`,
    },
  ].filter(Boolean);
}

/** What the weekly rhythm says to do today (Bangladesh time). */
export function todayRhythm(now, week) {
  const day = dhakaWeekday(now);
  const beforeNoon = dhakaHour(now) < 12;
  switch (day) {
    case 1:
      return beforeNoon
        ? `Deadline today at 12:00 PM (${fmtDeadline(week.endAt)}). Push to your branch, open a Pull Request and add your slide to the shared deck.`
        : 'The week has closed. Prepare your weekly report and your slide for the faculty meeting.';
    case 2:
      return beforeNoon
        ? 'Progress meeting with the faculty this morning. The next week opens at 12:00 PM.'
        : 'New week opened at 12:00 PM. Read your goal and time plan. In the evening: a 15-minute team sync, and move cards on the board.';
    case 3:
    case 4:
    case 5:
      return 'Main work day (your 1.5–2.5 days happen Wed–Sat). Start long trainings overnight.';
    case 6:
      return week.handoff
        ? `Hand-offs are due tonight. Yours: ${plain(week.handoff)}`
        : 'Hand-offs are due tonight (datasets and models other members need). Check if a teammate is waiting on you.';
    default:
      return 'Finish your steps, collect your numbers and write your part of the weekly report.';
  }
}

export function maintainItems(memberKey, week) {
  const branch = BRANCH[memberKey];
  return [
    'Post one <b>Done / Next / Blocked</b> stand-up in Weekly Chat every day.',
    `Commit small and often on <code>${branch}</code>. Your commit history is proof of your contribution.`,
    `Commit message format: <code>${memberKey}: what you did (week ${week})</code>.`,
    '<b>Never commit</b> images, videos, datasets, <code>.pt</code>/<code>.onnx</code> weights or API keys. Data and weights go to Drive.',
    `Keep paper notes in <code>docs/lit/${memberKey}.md</code> and read with the 3-pass method.`,
    'Blocked for more than one day? Tell the team leader at once.',
    "Bring at least one new number or figure to Tuesday's meeting. A failure with an explanation is fine.",
  ];
}
