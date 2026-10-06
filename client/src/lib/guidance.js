import { weekElapsed, weekStatus } from '../../../shared/weeks.js';
import { taskText } from './plan.js';
import { dhakaHour, dhakaWeekday, fmtDeadline } from './time.js';
import { plain, shorten } from './text.js';

/**
 * Personal suggestions for the "For you" tab.
 * Each item: { tone: 'ok' | 'info' | 'warn' | 'danger', text, action? }
 * `research` = { papersMine, perMember, datasetChosen, votedDataset } (Research board state).
 */
export function suggestionsFor({ week, stats, now, behindMates = [], teamAvg, carried = [], mentions = [], research }) {
  const n = week.week;
  const ws = weekStatus(n, now);
  const out = [];
  const remaining = stats.total - stats.done;
  const nextItem = stats.items.find((i) => !stats.doneMap[i.id]);

  for (const m of mentions.slice(0, 3)) {
    out.push({ tone: 'info', text: `${m.name} mentioned you in W${m.week} chat: “${shorten(m.text, 90)}”`, action: 'chat', week: m.week });
  }

  if (carried.length && ws === 'open') {
    const weeks = [...new Set(carried.map((c) => `W${c.week}`))].join(', ');
    out.push({ tone: 'danger', text: `${carried.length} unfinished task${carried.length > 1 ? 's' : ''} from ${weeks} ${carried.length > 1 ? 'are' : 'is'} at the top of your list. Finish them first.` });
  }

  // Research board reminders (dataset vote and paper picks) until they are done.
  if (research && ws !== 'closed') {
    if (!research.datasetChosen && !research.votedDataset) {
      out.push({ tone: 'warn', text: 'You have not voted for a dataset yet. Open the Research board and vote.', action: 'board' });
    } else if (!research.datasetChosen) {
      out.push({ tone: 'info', text: 'The dataset is not chosen yet. Agree in the team meeting, then the team leader marks it on the Research board.', action: 'board' });
    }
    if (research.papersMine < research.perMember) {
      const left = research.perMember - research.papersMine;
      out.push({ tone: 'warn', text: `Pick ${left} more paper${left > 1 ? 's' : ''} on the Research board before teammates take the ones you want.`, action: 'board' });
    }
  }

  if (!week.planned && stats.total === 0) {
    out.push({ tone: 'info', text: 'This week is not planned yet. Add your own tasks below, or wait for the team leader to add team tasks.' });
    return out;
  }

  if (ws === 'upcoming') {
    out.push({ tone: 'info', text: 'This week has not started yet. Read the goal and tasks early so you can start fast.' });
    return out;
  }

  if (stats.total && remaining === 0) {
    out.push({ tone: 'ok', text: `All ${stats.total} tasks are done. Great work!` });
    if (week.show[0]) out.push({ tone: 'info', text: `Prepare your Tuesday slide. Start with: ${shorten(plain(week.show[0]), 110)}` });
    if (behindMates.length) {
      out.push({ tone: 'info', text: `${behindMates.join(', ')} ${behindMates.length > 1 ? 'are' : 'is'} behind this week. Offer help in Weekly Chat.` });
    }
    return out;
  }

  if (ws === 'closed') {
    out.push({ tone: 'danger', text: `This week closed with ${remaining} task${remaining > 1 ? 's' : ''} unfinished. They move to the top of next week.` });
    return out;
  }

  if (nextItem) out.push({ tone: 'info', text: `Next up: ${shorten(taskText(nextItem), 130)}` });

  const pace = Math.round(weekElapsed(n, now) * 100);
  if (stats.pct + 15 < pace) {
    out.push({ tone: 'warn', text: `You are behind the pace: ${pace}% of the week has passed and you have done ${stats.pct}%. Pick the next task now.` });
  } else {
    out.push({ tone: 'ok', text: `You are on track (${stats.pct}% done, ${pace}% of the week passed).` });
  }

  const hoursLeft = (week.endAt - now) / 3600000;
  if (hoursLeft < 48) {
    out.push({ tone: 'danger', text: `Less than ${hoursLeft < 24 ? '1 day' : '2 days'} left and ${remaining} task${remaining > 1 ? 's' : ''} to go. Ask in Weekly Chat if anything blocks you.` });
  }

  if (stats.blocked) {
    out.push({ tone: 'danger', text: 'You are marked as blocked. Ask in Weekly Chat now. Blocked for more than one day? Tell the team leader.' });
  }

  if (teamAvg != null && stats.pct >= teamAvg + 20 && behindMates.length) {
    out.push({ tone: 'info', text: `You are ahead of the team average (${teamAvg}%). Maybe help ${behindMates[0]}.` });
  }

  if (dhakaWeekday(now) === 1 && dhakaHour(now) < 12) {
    out.push({ tone: 'warn', text: 'Deadline today at 12:00 PM. Push your work to GitHub and open a Pull Request.' });
  }
  return out;
}

/**
 * Checklist for the 24-hour break after a week closes (report + faculty meeting).
 * Each item: { title, html?, items? (HTML list) }
 */
export function breakInstructions(week, nextWeek) {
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
      items: week.faculty.length ? week.faculty : ['What you did, your numbers, your problems and your plan for next week'],
    },
    {
      title: 'Upload your work to GitHub',
      html: 'Push your notes, code and results (never datasets or weights), open a Pull Request, and add your slide to the shared deck.',
    },
    {
      title: 'Team sync (15 minutes)',
      html: 'Meet the team in the evening and agree on next week. Check the Research board is up to date.',
    },
    nextWeek && {
      title: `Read Week ${nextWeek.week}: ${plain(nextWeek.title)}`,
      html: nextWeek.goal ? `<b>Goal:</b> ${nextWeek.goal}` : 'Not planned yet. Add your own tasks for it in My Work.',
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
        ? `Deadline today at 12:00 PM (${fmtDeadline(week.endAt)}). Push your work, open a Pull Request and add your slide to the shared deck.`
        : 'The week has closed. Prepare your weekly report and your slide for the faculty meeting.';
    case 2:
      return beforeNoon
        ? 'Progress meeting with the faculty this morning. The next week opens at 12:00 PM.'
        : 'New week opened at 12:00 PM. Read the goal and tasks, and add your own tasks if you need them.';
    case 3:
    case 4:
    case 5:
      return 'Main work day (your 1.5–2.5 days happen Wed–Sat). Start long trainings overnight.';
    case 6:
      return 'Finish the main work today, and share anything teammates need (dataset, results, links) in Weekly Chat.';
    default:
      return 'Finish your tasks, collect your numbers and write your part of the weekly report.';
  }
}

export function maintainItems() {
  return [
    'Post one <b>Done / Next / Blocked</b> stand-up in Weekly Chat every day.',
    'Keep your two papers up to date on the <b>Research board</b>: code link and a short note.',
    'Commit small and often on your own branch. Your commit history is proof of your contribution.',
    '<b>Never commit</b> images, videos, datasets, <code>.pt</code>/<code>.onnx</code> weights or API keys. Data and weights go to Drive.',
    'Keep paper notes in <code>docs/lit/&lt;your-name&gt;.md</code> and read with the 3-pass method.',
    'Blocked for more than one day? Tell the team leader at once.',
    "Bring at least one new number or figure to Tuesday's meeting. A failure with an explanation is fine.",
  ];
}
