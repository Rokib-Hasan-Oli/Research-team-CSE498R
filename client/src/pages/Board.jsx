import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BookOpen, CheckCircle2, Code, Database, ExternalLink, FolderOpen, Pencil, Plus, Search, ThumbsUp, Trash2, Trophy } from 'lucide-react';
import { SUGGESTED_PAPERS } from '../../../shared/research.js';
import { WEEKS } from '../../../shared/weeks.js';
import { Avatar, Card, CardTitle, Sheet } from '../components/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useTeam } from '../context/TeamContext.jsx';
import { api } from '../lib/api.js';
import { boardWeek } from '../lib/plan.js';

function useAction(reload) {
  const [error, setError] = useState('');
  const run = async (fn) => {
    setError('');
    try {
      await fn();
      await reload();
      return true;
    } catch (e) {
      setError(e.message);
      return false;
    }
  };
  return [run, error, setError];
}

const ext = (url) => (
  <a href={url} target="_blank" rel="noopener noreferrer" className="ext">
    <ExternalLink size={13} />
  </a>
);

// ---------------- Dataset vote ----------------

function DatasetCard({ d, week, users, user, run }) {
  const weekVotes = d.votes?.[week] || [];
  const voted = weekVotes.includes(user?.id);
  const voters = weekVotes.map((id) => users.find((u) => u.id === id)).filter(Boolean);
  const chosen = (d.chosenWeeks || []).includes(week);
  const otherWeeks = (d.chosenWeeks || []).filter((w) => w !== week);
  const canRemove = user && !d.chosenWeeks?.length && (d.addedBy?.id === user.id || user.isLeader);
  return (
    <div className={`ds-card ${chosen ? 'chosen' : ''}`}>
      <div className="ds-main">
        <div className="ds-title">
          {chosen && <CheckCircle2 size={17} className="ok-icon" />}
          <b>{d.name}</b>
          {d.link && ext(d.link)}
          {otherWeeks.map((w) => (
            <span key={w} className="chip st-ok">
              Used in W{w}
            </span>
          ))}
        </div>
        <div className="ds-meta">
          {d.size && <span>{d.size}</span>}
          {d.notes && <span>{d.notes}</span>}
        </div>
        <small className="muted">{d.suggested ? 'From the research plan' : `Added by ${d.addedBy?.name || 'a teammate'}`}</small>
      </div>
      <div className="ds-side">
        <div className="voters" title={voters.map((v) => v.name).join(', ')}>
          {voters.map((v) => (
            <Avatar key={v.id} name={v.name} member={v.member} size={24} />
          ))}
          <span className="muted small">
            {voters.length} vote{voters.length === 1 ? '' : 's'}
          </span>
        </div>
        {user && (
          <div className="row-btns">
            <button type="button" className={`btn sm ${voted ? 'btn-primary' : 'btn-soft'}`} onClick={() => run(() => api(`/board/datasets/${d._id}/vote`, { method: 'POST', body: { week } }))}>
              <ThumbsUp size={14} /> {voted ? 'Voted' : 'Vote'}
            </button>
            {user.isLeader && (
              <button type="button" className={`btn sm ${chosen ? 'btn-ok' : 'btn-soft'}`} onClick={() => run(() => api(`/board/datasets/${d._id}/choose`, { method: 'POST', body: { week } }))}>
                <Trophy size={14} /> {chosen ? `Chosen for W${week}` : `Choose for W${week}`}
              </button>
            )}
            {canRemove && (
              <button
                type="button"
                className="icon-btn sm"
                aria-label="Remove dataset"
                onClick={() => window.confirm(`Remove “${d.name}” from the board?`) && run(() => api(`/board/datasets/${d._id}`, { method: 'DELETE' }))}
              >
                <Trash2 size={14} />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function AddDataset({ run, week }) {
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ name: '', link: '', size: '', notes: '' });
  if (!open) {
    return (
      <button type="button" className="btn btn-soft sm" onClick={() => setOpen(true)}>
        <Plus size={15} /> Add another dataset
      </button>
    );
  }
  return (
    <form
      className="form add-ds"
      onSubmit={async (e) => {
        e.preventDefault();
        if (await run(() => api('/board/datasets', { method: 'POST', body: { ...f, week } }))) {
          setF({ name: '', link: '', size: '', notes: '' });
          setOpen(false);
        }
      }}
    >
      <div className="grid-2">
        <input placeholder="Dataset name *" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required />
        <input placeholder="Link (https://…)" value={f.link} onChange={(e) => setF({ ...f, link: e.target.value })} />
        <input placeholder="Size, e.g. 1,200 images" value={f.size} onChange={(e) => setF({ ...f, size: e.target.value })} />
        <input placeholder="Notes: labels, license, conditions" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} />
      </div>
      <div className="row-btns">
        <button className="btn btn-primary sm">Add dataset</button>
        <button type="button" className="btn btn-soft sm" onClick={() => setOpen(false)}>
          Cancel
        </button>
      </div>
    </form>
  );
}

// ---------------- Papers ----------------

function PaperCard({ p, mine, run, canRemove }) {
  const [editing, setEditing] = useState(false);
  const [f, setF] = useState({ code: p.code || '', notes: p.notes || '' });
  return (
    <div className="paper-slot filled">
      <div className="ps-title">
        {p.ref && <span className="paper-num">{p.ref}</span>}
        <b>{p.title}</b>
        {p.link && ext(p.link)}
      </div>
      <div className="ps-meta">
        {p.year && <span>{p.year}</span>}
        {p.code ? (
          <a href={p.code} target="_blank" rel="noopener noreferrer" className="chip st-ok">
            <Code size={12} /> Code
          </a>
        ) : (
          <span className="chip st-upcoming">No code link yet</span>
        )}
      </div>
      {p.local && (
        <small className="muted ps-local">
          <FolderOpen size={12} /> {p.local}
        </small>
      )}
      {p.notes && !editing && <p className="ps-notes">{p.notes}</p>}
      {editing ? (
        <form
          className="form"
          onSubmit={async (e) => {
            e.preventDefault();
            if (await run(() => api(`/board/papers/${p._id}`, { method: 'PATCH', body: f }))) setEditing(false);
          }}
        >
          <input placeholder="Code link (GitHub, Papers with Code …)" value={f.code} onChange={(e) => setF({ ...f, code: e.target.value })} />
          <input placeholder="Short note: key result, does the code run? …" maxLength={300} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} />
          <div className="row-btns">
            <button className="btn btn-primary sm">Save</button>
            <button type="button" className="btn btn-soft sm" onClick={() => setEditing(false)}>
              Cancel
            </button>
          </div>
        </form>
      ) : (
        (mine || canRemove) && (
          <div className="row-btns">
            {mine && (
              <button type="button" className="btn btn-soft sm" onClick={() => setEditing(true)}>
                <Pencil size={13} /> Code link & note
              </button>
            )}
            <button
              type="button"
              className="icon-btn sm"
              aria-label="Remove paper"
              onClick={() => window.confirm('Remove this paper from the list?') && run(() => api(`/board/papers/${p._id}`, { method: 'DELETE' }))}
            >
              <Trash2 size={14} />
            </button>
          </div>
        )
      )}
    </div>
  );
}

function PaperPicker({ open, onClose, papers, users, run, week }) {
  const [q, setQ] = useState('');
  const [own, setOwn] = useState({ title: '', link: '', year: '' });
  const takenBy = (s) => {
    const p = papers.find((x) => x.ref === s.ref || x.title.toLowerCase() === s.title.toLowerCase());
    return p ? `${users.find((u) => u.id === p.userId)?.name || p.name} (W${p.week})` : null;
  };
  const list = SUGGESTED_PAPERS.filter((s) => !q || `${s.title} ${s.year} ${s.group} ${s.ref}`.toLowerCase().includes(q.toLowerCase()));
  const groups = [...new Set(list.map((s) => s.group))];
  const pick = async (body) => {
    if (await run(() => api('/board/papers', { method: 'POST', body: { ...body, week } }))) onClose();
  };
  return (
    <Sheet open={open} onClose={onClose} title={`Pick a paper for Week ${week}`}>
      <div className="picker">
        <div className="input-icon">
          <Search size={17} />
          <input placeholder="Search the 32 papers from the research plan" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="picker-list">
          {groups.map((g) => (
            <div key={g}>
              <div className="label">{g}</div>
              {list
                .filter((s) => s.group === g)
                .map((s) => {
                  const by = takenBy(s);
                  return (
                    <button key={s.ref} type="button" className="pick-row" disabled={!!by} onClick={() => pick({ ref: s.ref })}>
                      <span className="paper-num">{s.ref}</span>
                      <span className="pick-text">
                        <b>{s.title}</b>
                        <small>
                          {s.year}
                          {s.hasCode && ' · has code'}
                          {s.local && ' · PDF in Papers folder'}
                          {by && ` · picked by ${by}`}
                        </small>
                      </span>
                    </button>
                  );
                })}
            </div>
          ))}
          {list.length === 0 && <p className="muted small">No paper matches “{q}”.</p>}
        </div>
        <form
          className="form own-paper"
          onSubmit={(e) => {
            e.preventDefault();
            pick(own);
          }}
        >
          <div className="label">Not on the list? Add your own</div>
          <input placeholder="Paper title *" value={own.title} onChange={(e) => setOwn({ ...own, title: e.target.value })} required />
          <div className="grid-2">
            <input placeholder="Link (arXiv, IEEE, PDF …)" value={own.link} onChange={(e) => setOwn({ ...own, link: e.target.value })} />
            <input placeholder="Year" value={own.year} onChange={(e) => setOwn({ ...own, year: e.target.value })} />
          </div>
          <button className="btn btn-primary sm">Pick this paper</button>
        </form>
      </div>
    </Sheet>
  );
}

export default function Board() {
  const { user } = useAuth();
  const team = useTeam();
  const { users, board, reload } = team;
  const [run, error] = useAction(reload);
  const [picking, setPicking] = useState(false);
  const [params, setParams] = useSearchParams();
  const week = Math.min(WEEKS.length, Math.max(1, Number(params.get('week')) || boardWeek()));
  const perMember = board.perMember || 2;
  const votesFor = (d) => d.votes?.[week]?.length || 0;
  const isChosen = (d) => (d.chosenWeeks || []).includes(week);
  const datasets = [...board.datasets].sort((a, b) => isChosen(b) - isChosen(a) || votesFor(b) - votesFor(a));
  const chosen = board.datasets.find(isChosen);
  const weekPapers = board.papers.filter((p) => p.week === week);
  const totalSlots = users.length * perMember;

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h2>
            <BookOpen size={22} /> Research board
          </h2>
          <p className="muted">
            Every week: choose the dataset together, and each member picks {perMember} papers ({totalSlots || 8} per week). A paper can only be picked once in the whole project.
          </p>
        </div>
        <span className="chip st-ok">{board.papers.length} papers picked so far</span>
      </div>
      <div className="week-chips scroll" aria-label="Week">
        {WEEKS.map((w) => (
          <button
            key={w.week}
            type="button"
            className={`wchip ${w.week === week ? 'on' : ''} ${w.week === boardWeek() ? 'now' : ''}`}
            onClick={() => setParams({ week: String(w.week) })}
          >
            W{w.week}
            {board.datasets.some((d) => (d.chosenWeeks || []).includes(w.week)) && <span className="dot ok" />}
          </button>
        ))}
      </div>
      {error && <p className="banner warn">{error}</p>}
      {!user && <p className="banner info-static">Log in to vote, pick your papers and add code links.</p>}

      <Card>
        <CardTitle icon={Database} right={<span className="muted small">{board.datasets.length} candidates</span>}>
          1 · Dataset for Week {week}
        </CardTitle>
        {chosen ? (
          <div className="chosen-banner">
            <CheckCircle2 size={20} />
            <div>
              <small>Chosen for Week {week}</small>
              <b>{chosen.name}</b>
              {chosen.chosenBy && <span className="muted small"> · marked by {chosen.chosenBy.name}</span>}
            </div>
          </div>
        ) : (
          <p className="muted small step-hint">
            Look at each candidate, vote for the ones you like for Week {week}, and agree in the team meeting.{' '}
            {user?.isLeader ? 'Then press “Choose” on the final one.' : 'The team leader then marks the choice.'}
          </p>
        )}
        <div className="ds-list">
          {datasets.map((d) => (
            <DatasetCard key={d._id} d={d} week={week} users={users} user={user} run={run} />
          ))}
        </div>
        {user && <AddDataset run={run} week={week} />}
      </Card>

      <Card>
        <CardTitle icon={BookOpen} right={<span className="muted small">{weekPapers.length} of {totalSlots || 8} picked</span>}>
          2 · Papers for Week {week} ({perMember} per member)
        </CardTitle>
        <p className="muted small step-hint">
          Pick from the research plan list or add your own. Later, add the code link and a short note (key result, does the code run?) to each of your papers.
        </p>
        <div className="paper-grid">
          {users.map((u) => {
            const mine = user?.id === u.id;
            const list = weekPapers.filter((p) => p.userId === u.id);
            return (
              <div key={u.id} className={`member-papers b-${u.member} ${mine ? 'mine' : ''}`}>
                <div className="mp-head">
                  <Avatar name={u.name} member={u.member} size={34} />
                  <b>{mine ? `${u.name} (you)` : u.name}</b>
                  <span className={`chip ${list.length >= perMember ? 'st-done' : 'st-upcoming'}`}>
                    {list.length}/{perMember}
                  </span>
                </div>
                {list.map((p) => (
                  <PaperCard key={p._id} p={p} mine={mine} run={run} canRemove={mine || !!user?.isLeader} />
                ))}
                {Array.from({ length: Math.max(0, perMember - list.length) }).map((_, i) =>
                  mine ? (
                    <button key={i} type="button" className="paper-slot empty mine" onClick={() => setPicking(true)}>
                      <Plus size={16} /> Pick a paper
                    </button>
                  ) : (
                    <div key={i} className="paper-slot empty">
                      Not picked yet
                    </div>
                  ),
                )}
              </div>
            );
          })}
        </div>
      </Card>

      <PaperPicker open={picking} onClose={() => setPicking(false)} papers={board.papers} users={users} run={run} week={week} />
    </div>
  );
}
