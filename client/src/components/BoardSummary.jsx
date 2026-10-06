import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, CheckCircle2, Database } from 'lucide-react';
import { useTeam } from '../context/TeamContext.jsx';
import { Bar, Card, CardTitle } from './ui.jsx';

/** One week of the Research board at a glance: dataset decision and paper picks. */
export default function BoardSummary({ user, week }) {
  const { users, board } = useTeam();
  const perMember = board.perMember || 2;
  const chosen = board.datasets.find((d) => (d.chosenWeeks || []).includes(week));
  const votes = (d) => d.votes?.[week]?.length || 0;
  const top = [...board.datasets].sort((a, b) => votes(b) - votes(a))[0];
  const papers = board.papers.filter((p) => p.week === week);
  const total = users.length * perMember || 8;
  const mine = user ? papers.filter((p) => p.userId === user.id) : [];
  const myVote = user ? board.datasets.some((d) => d.votes?.[week]?.includes(user.id)) : false;

  return (
    <Card className="board-summary">
      <CardTitle icon={BookOpen} right={<Link to={`/board?week=${week}`} className="link small">Open board <ArrowRight size={14} /></Link>}>
        Research board · Week {week}
      </CardTitle>
      <div className="bs-row">
        <Database size={18} />
        <div>
          <small>Dataset</small>
          {chosen ? (
            <b className="ok-text">
              <CheckCircle2 size={14} /> {chosen.name}
            </b>
          ) : (
            <b>
              Not chosen yet
              {top && votes(top) ? <span className="muted"> · leading: {top.name} ({votes(top)})</span> : null}
            </b>
          )}
          {user && !chosen && <span className={`chip ${myVote ? 'st-ok' : 'st-behind'}`}>{myVote ? 'You voted' : 'You have not voted'}</span>}
        </div>
      </div>
      <div className="bs-row">
        <BookOpen size={18} />
        <div className="bs-papers">
          <small>Papers picked</small>
          <b>
            {papers.length} of {total}
          </b>
          <Bar pct={Math.round((papers.length / total) * 100)} color="var(--accent)" />
          {user && (
            <span className={`chip ${mine.length >= perMember ? 'st-ok' : 'st-behind'}`}>
              Yours: {mine.length}/{perMember}
            </span>
          )}
        </div>
      </div>
      {user && mine.length > 0 && (
        <ul className="bs-mine">
          {mine.map((p) => (
            <li key={p._id}>
              {p.ref && <span className="paper-num">{p.ref}</span>} {p.title}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
