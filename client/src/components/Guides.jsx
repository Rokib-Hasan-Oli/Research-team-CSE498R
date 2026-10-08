import { useState } from 'react';
import { BookOpen, CalendarClock, Code, FlaskConical, GitBranch, Lightbulb, NotebookPen, Presentation } from 'lucide-react';
import { GUIDES } from '../lib/guides.js';
import { CodeBlock, Html } from './ui.jsx';

const ICONS = { BookOpen, CalendarClock, Code, FlaskConical, GitBranch, NotebookPen, Presentation };

/** "How we work": pick a topic, read its steps in order. */
export default function Guides() {
  const [active, setActive] = useState(GUIDES[1].id);
  const g = GUIDES.find((x) => x.id === active) || GUIDES[0];
  const Icon = ICONS[g.icon] || BookOpen;
  return (
    <div className="guide-box">
      <nav className="guide-tabs" aria-label="Guides">
        {GUIDES.map((x, i) => {
          const TabIcon = ICONS[x.icon] || BookOpen;
          return (
            <button key={x.id} type="button" className={x.id === active ? 'on' : ''} onClick={() => setActive(x.id)} aria-pressed={x.id === active}>
              <span className="gt-num">{i + 1}</span>
              <TabIcon size={16} />
              <span>{x.title}</span>
            </button>
          );
        })}
      </nav>
      <article className="guide-detail">
        <header>
          <span className="gd-icon">
            <Icon size={22} />
          </span>
          <div>
            <h3>{g.title}</h3>
            <p className="muted">{g.summary}</p>
          </div>
        </header>
        <ol className="guide-steps">
          {g.steps.map((s, i) => (
            <li key={s.title}>
              <span className="gs-num">{i + 1}</span>
              <div>
                <b>
                  {s.title}
                  {s.when && <span className="gs-when">{s.when}</span>}
                </b>
                <Html as="p" html={s.html} />
              </div>
            </li>
          ))}
        </ol>
        {g.code && <CodeBlock caption={g.code.caption} code={g.code.code} />}
        {g.note && (
          <p className="guide-note">
            <Lightbulb size={16} />
            <Html html={g.note} />
          </p>
        )}
      </article>
    </div>
  );
}
