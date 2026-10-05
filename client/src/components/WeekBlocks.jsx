import { useState } from 'react';
import {
  ArrowRightLeft,
  BookOpen,
  Bug,
  Check,
  ChevronDown,
  Code,
  GitBranch,
  History,
  Lightbulb,
  Presentation,
  Sparkles,
  Target,
  CalendarDays,
  TriangleAlert,
  Megaphone,
} from 'lucide-react';
import { CodeBlock, Html } from './ui.jsx';

export function Goal({ week }) {
  return (
    <div className="goal">
      <Target size={20} />
      <div>
        <small>Goal of the week</small>
        <Html as="p" html={week.goal} />
      </div>
    </div>
  );
}

export function Handoff({ week }) {
  if (!week.handoff) return null;
  return (
    <div className="handoff">
      <ArrowRightLeft size={18} />
      <div>
        <small>Hand-off</small>
        <Html as="p" html={week.handoff} />
      </div>
    </div>
  );
}

/** The "How to do it" checklist. Pass onToggle to make it tickable. */
export function Steps({ week, doneMap = {}, onToggle, busy }) {
  const done = week.steps.filter((s) => doneMap[s.id]).length;
  return (
    <div className="steps-wrap">
      <div className="steps-head">
        <h4>How to do it</h4>
        <span className="muted">
          {done}/{week.steps.length} done
        </span>
      </div>
      <ol className="steps">
        {week.steps.map((s, i) => {
          const checked = !!doneMap[s.id];
          const content = (
            <>
              <span className={`tick ${checked ? 'on' : ''}`}>{checked ? <Check size={15} strokeWidth={3} /> : i + 1}</span>
              <Html className="step-text" html={s.html} />
            </>
          );
          return (
            <li key={s.id} className={checked ? 'done' : ''}>
              {onToggle ? (
                <button
                  type="button"
                  className="step-btn"
                  aria-pressed={checked}
                  disabled={busy === s.id}
                  onClick={() => onToggle(s.id, !checked)}
                >
                  {content}
                </button>
              ) : (
                <div className="step-btn static">{content}</div>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/**
 * Unfinished steps from closed weeks, shown on top of the current week.
 * Steps ticked during this visit stay in the list (marked done) so the rows don't shift under a second tap.
 */
export function CarriedSteps({ steps, doneMap = {}, onToggle, busy }) {
  if (!steps.length) return null;
  const left = steps.filter((s) => !doneMap[s.id]).length;
  return (
    <div className={`carried ${left === 0 ? 'cleared' : ''}`}>
      <div className="steps-head">
        <h4>
          <History size={17} /> Carried over from earlier weeks
        </h4>
        <span className={`chip ${left ? 'st-late' : 'st-done'}`}>{left ? `${left} left` : 'All caught up'}</span>
      </div>
      <p className="muted small">These were not finished before their deadline. Do them first.</p>
      <ol className="steps">
        {steps.map((s) => {
          const checked = !!doneMap[s.id];
          return (
            <li key={s.id} className={checked ? 'done' : ''}>
              <button type="button" className="step-btn" aria-pressed={checked} disabled={busy === s.id} onClick={() => onToggle(s, !checked)}>
                <span className={`tick ${checked ? 'on' : ''}`}>{checked && <Check size={15} strokeWidth={3} />}</span>
                <span className="step-text">
                  <span className="carried-tag">
                    W{s.week} · Step {s.num}
                  </span>
                  <Html html={s.html} />
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

const LIST_META = {
  timePlan: { icon: CalendarDays, title: 'Time plan' },
  show: { icon: Presentation, title: 'Show on Tuesday' },
  expected: { icon: Sparkles, title: 'Expected result' },
  faculty: { icon: Megaphone, title: 'Update for the faculty' },
  github: { icon: GitBranch, title: 'Upload to GitHub' },
  tips: { icon: Lightbulb, title: 'Tips & tricks' },
  warnings: { icon: TriangleAlert, title: 'Warnings' },
};

export function ListBlock({ week, field, className = '' }) {
  const items = week[field];
  if (!items?.length) return null;
  const { icon: Icon, title } = LIST_META[field];
  return (
    <div className={`blk blk-${field} ${className}`}>
      <h4>
        <Icon size={16} />
        {title}
      </h4>
      <ul>
        {items.map((h, i) => (
          <Html as="li" key={i} html={h} />
        ))}
      </ul>
    </div>
  );
}

export function Papers({ week }) {
  if (!week.papers.length) return null;
  return (
    <div className="blk">
      <h4>
        <BookOpen size={16} />
        Papers to read this week
      </h4>
      <div className="papers">
        {week.papers.map((p) => (
          <article key={p.num} className="paper">
            <span className="paper-num">{p.num}</span>
            <div>
              <b>{p.title}</b>
              {p.where && <div className="muted small">{p.where}</div>}
              <Html as="p" html={p.what} />
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

export function Errors({ week }) {
  if (!week.errors.length) return null;
  return (
    <div className="blk">
      <h4>
        <Bug size={16} />
        Possible errors and fixes
      </h4>
      <div className="errors">
        {week.errors.map((e, i) => (
          <div key={i} className="err">
            <Html as="div" className="err-problem" html={e.problem} />
            <Html as="div" className="err-fix" html={e.fix} />
          </div>
        ))}
      </div>
    </div>
  );
}

export function CodeSnippets({ week }) {
  if (!week.code.length) return null;
  return (
    <div className="blk">
      <h4>
        <Code size={16} />
        Code you can start from
      </h4>
      {week.code.map((c, i) => (
        <CodeBlock key={i} caption={c.caption} code={c.code} />
      ))}
    </div>
  );
}

export function Collapse({ title, icon: Icon, count, defaultOpen = false, children }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className={`collapse ${open ? 'open' : ''}`}>
      <button type="button" className="collapse-head" onClick={() => setOpen(!open)} aria-expanded={open}>
        {Icon && <Icon size={18} />}
        <span>{title}</span>
        {count != null && <span className="count">{count}</span>}
        <ChevronDown size={18} className="chev" />
      </button>
      {open && <div className="collapse-body">{children}</div>}
    </div>
  );
}
