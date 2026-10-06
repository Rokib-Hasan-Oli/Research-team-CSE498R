import { Link, Navigate, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Lightbulb } from 'lucide-react';
import { WEEKS } from '../../../shared/weeks.js';
import { CodeSnippets, Errors, Goal, Handoff, ListBlock, Papers, Steps } from '../components/WeekBlocks.jsx';
import { Card } from '../components/ui.jsx';
import { getWeek, MEMBER, MEMBERS, SHORT } from '../lib/workbook.js';

/**
 * The original role-based workbook (498R_Team_Workbook.html), read-only.
 * The team now follows the shared plan in My Work; this page is kept as a source of ideas for later weeks.
 */
export default function PlanWeek() {
  const { member, week: weekParam } = useParams();
  const n = Number(weekParam);
  const m = MEMBER[member];
  const week = getWeek(member, n);
  if (!m || !week) return <Navigate to="/" replace />;

  return (
    <div className="page">
      <p className="banner info-static">
        <Lightbulb size={18} />
        <span>
          This is the <b>original role-based workbook</b>, kept as a source of ideas. The team now follows the shared plan in <Link to="/my-work">My Work</Link>.
        </span>
      </p>
      <div className="plan-switch">
        <div className="seg" role="tablist" aria-label="Member">
          {MEMBERS.map((x) => (
            <Link key={x.key} to={`/plan/${x.key}/${n}`} role="tab" aria-selected={x.key === member} className={`seg-btn c-${x.key}`}>
              <b>{x.num}</b> {SHORT[x.key]}
            </Link>
          ))}
        </div>
        <div className="week-chips" aria-label="Week">
          {WEEKS.map((w) => (
            <Link key={w.week} to={`/plan/${member}/${w.week}`} className={`wchip ${w.week === n ? 'on' : ''}`}>
              W{w.week}
            </Link>
          ))}
        </div>
      </div>

      <header className={`week-hero g-${member}`}>
        <span className="role-num">
          Member {m.num} · {m.role} · Week {n} · {week.phase}
        </span>
        <h2>{week.title}</h2>
        <p>Original role-based plan · for ideas only</p>
      </header>

      <div className="split">
        <div className="col-main">
          <Card>
            <Goal week={week} />
            <Handoff week={week} />
            <Steps week={week} />
          </Card>
          <Card>
            <ListBlock week={week} field="timePlan" />
            <CodeSnippets week={week} />
          </Card>
        </div>
        <div className="col-side">
          <Card>
            <ListBlock week={week} field="show" />
            <ListBlock week={week} field="expected" />
            <ListBlock week={week} field="faculty" />
            <ListBlock week={week} field="github" />
          </Card>
          <Card>
            <ListBlock week={week} field="tips" className="tone-tip" />
            <ListBlock week={week} field="warnings" className="tone-warn" />
          </Card>
        </div>
      </div>
      <Card>
        <Papers week={week} />
        <Errors week={week} />
      </Card>

      <div className="pager">
        {n > 1 ? (
          <Link to={`/plan/${member}/${n - 1}`} className="btn btn-soft">
            <ArrowLeft size={16} /> Week {n - 1}
          </Link>
        ) : (
          <span />
        )}
        {n < WEEKS.length && (
          <Link to={`/plan/${member}/${n + 1}`} className="btn btn-soft">
            Week {n + 1} <ArrowRight size={16} />
          </Link>
        )}
      </div>
    </div>
  );
}
