import { Link, Navigate, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, ListChecks } from 'lucide-react';
import { WEEKS } from '../../../shared/weeks.js';
import { CodeSnippets, Errors, Goal, Handoff, ListBlock, Papers, Steps } from '../components/WeekBlocks.jsx';
import { Card } from '../components/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useTeam } from '../context/TeamContext.jsx';
import { weekStats } from '../lib/progress.js';
import { fmtDeadline } from '../lib/time.js';
import { getWeek, MEMBER, MEMBERS, SHORT } from '../lib/workbook.js';

/** Read-only view of one member's week, straight from the workbook. */
export default function PlanWeek() {
  const { member, week: weekParam } = useParams();
  const { user } = useAuth();
  const { users, index } = useTeam();
  const n = Number(weekParam);
  const m = MEMBER[member];
  const week = getWeek(member, n);
  if (!m || !week) return <Navigate to="/" replace />;

  // Show the ticks of whoever holds this role (first account with that member key).
  const owner = users.find((u) => u.member === member);
  const doneMap = owner ? weekStats(owner, n, index).doneMap : {};
  const mine = user?.member === member;

  return (
    <div className="page">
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
        <p>
          Due {fmtDeadline(WEEKS[n - 1].end)}
          {owner && ` · ${owner.name}`}
        </p>
        {mine && (
          <Link to={`/my-work?week=${n}`} className="btn btn-light sm">
            <ListChecks size={16} /> Open in My Work
          </Link>
        )}
      </header>

      <div className="split">
        <div className="col-main">
          <Card>
            <Goal week={week} />
            <Handoff week={week} />
            <Steps week={week} doneMap={doneMap} />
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
