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

const shortUrl = (url) => {
  try {
    const u = new URL(url);
    return (u.hostname.replace(/^www\./, '') + u.pathname).replace(/\/$/, '');
  } catch {
    return url;
  }
};

// ---------------- Tab 1: Selection ----------------

function WeekGlance({ week, board, users, perMember }) {
  const votesFor = (d) => d.votes?.[week]?.length || 0;
  const chosen = board.datasets.find((d) => (d.chosenWeeks || []).includes(week));
  const leading = [...board.datasets].sort((a, b) => votesFor(b) - votesFor(a))[0];
  const voterIds = new Set(board.datasets.flatMap((d) => d.votes?.[week] || []));
  const weekPapers = board.papers.filter((p) => p.week === week);
  return (
    <Card className="glance">
      <CardTitle icon={Trophy}>Week {week} at a glance</CardTitle>
      <div className="glance-grid">
        <div className={`glance-box ${chosen ? 'ok' : ''}`}>
          <small>Dataset</small>
          {chosen ? (
            <b>
              <CheckCircle2 size={16} /> {chosen.name}
            </b>
          ) : leading && votesFor(leading) ? (
            <b>
              Not chosen yet · leading: {leading.name} ({votesFor(leading)} vote{votesFor(leading) === 1 ? '' : 's'})
            </b>
          ) : (
            <b>Not chosen yet · no votes</b>
          )}
          <div className="glance-voters">
            {users.map((u) => (
              <span key={u.id} className={`gv ${voterIds.has(u.id) ? 'yes' : ''}`} title={`${u.name}: ${voterIds.has(u.id) ? 'voted' : 'not voted yet'}`}>
                <Avatar name={u.name} member={u.member} size={26} />
              </span>
            ))}
            <span className="muted small">
              {voterIds.size} of {users.length} voted
            </span>
          </div>
        </div>
        <div className="glance-box">
          <small>Papers picked</small>
          <b>
            {weekPapers.length} of {users.length * perMember || 8}
          </b>
          <ul className="glance-papers">
            {users.map((u) => {
              const list = weekPapers.filter((p) => p.userId === u.id);
              return (
                <li key={u.id}>
                  <span className={`dot-m c-${u.member}`} />
                  <b>{u.name}</b>
                  <span className="muted">{list.length ? list.map((p) => p.ref || 'own paper').join(', ') : 'nothing yet'}</span>
                  <span className={`chip ${list.length >= perMember ? 'st-done' : 'st-upcoming'}`}>
                    {list.length}/{perMember}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </Card>
  );
}

// ---------------- Tab 2: all datasets ----------------

function DatasetCatalog({ board, users, user, run, week }) {
  const [q, setQ] = useState('');
  const list = board.datasets.filter((d) => !q || `${d.name} ${d.notes} ${d.size}`.toLowerCase().includes(q.toLowerCase()));
  const totalVotes = (d) => Object.values(d.votes || {}).flat().length;
  return (
    <Card>
      <CardTitle icon={Database} right={<span className="muted small">{board.datasets.length} datasets</span>}>
        All datasets
      </CardTitle>
      <div className="input-icon catalog-search">
        <Search size={17} />
        <input placeholder="Search datasets" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="catalog">
        {list.map((d) => (
          <article key={d._id} className="cat-item">
            <div className="cat-main">
              <b className="cat-title">{d.name}</b>
              <div className="cat-meta">
                {d.size && <span className="chip st-upcoming">{d.size}</span>}
                {(d.chosenWeeks || []).map((w) => (
                  <span key={w} className="chip st-ok">
                    Chosen for W{w}
                  </span>
                ))}
                <span className="muted small">
                  {totalVotes(d)} vote{totalVotes(d) === 1 ? '' : 's'} in total
                </span>
              </div>
              {d.notes && <p className="cat-notes">{d.notes}</p>}
              <div className="cat-links">
                {d.link ? (
                  <a href={d.link} target="_blank" rel="noopener noreferrer">
                    <ExternalLink size={13} /> {shortUrl(d.link)}
                  </a>
                ) : (
                  <span className="muted small">No link (collect it yourselves)</span>
                )}
              </div>
              <small className="muted">{d.suggested ? 'From the research plan' : `Added by ${d.addedBy?.name || 'a teammate'}`}</small>
            </div>
          </article>
        ))}
        {list.length === 0 && <p className="muted small">No dataset matches “{q}”.</p>}
      </div>
      {user && <AddDataset run={run} week={week} />}
    </Card>
  );
}

// ---------------- Tab 3: all papers ----------------

function PaperCatalog({ board, users, user, run, week, perMember }) {
  const [q, setQ] = useState('');
  const [topic, setTopic] = useState('all');
  const [status, setStatus] = useState('all');
  const pickedBy = (s) => board.papers.find((p) => (s.ref && p.ref === s.ref) || p.title.toLowerCase() === s.title.toLowerCase());
  // The 32 papers from the research plan, plus papers members added themselves.
  const custom = board.papers
    .filter((p) => !p.ref)
    .map((p) => ({ ref: '', title: p.title, year: p.year, group: 'Added by the team', link: p.link, code: p.code, hasCode: !!p.code, local: '' }));
  const all = [...SUGGESTED_PAPERS, ...custom];
  const groups = [...new Set(all.map((p) => p.group))];
  const mineThisWeek = user ? board.papers.filter((p) => p.userId === user.id && p.week === week).length : 0;
  const canPick = user && mineThisWeek < perMember;

  const list = all.filter((s) => {
    const picked = pickedBy(s);
    if (q && !`${s.ref} ${s.title} ${s.year} ${s.group}`.toLowerCase().includes(q.toLowerCase())) return false;
    if (topic !== 'all' && s.group !== topic) return false;
    if (status === 'available' && picked) return false;
    if (status === 'picked' && !picked) return false;
    if (status === 'code' && !(s.hasCode || picked?.code)) return false;
    return true;
  });

  return (
    <Card>
      <CardTitle icon={BookOpen} right={<span className="muted small">{board.papers.length} of {all.length} picked</span>}>
        All papers
      </CardTitle>
      <div className="catalog-filters">
        <div className="input-icon catalog-search">
          <Search size={17} />
          <input placeholder="Search title, year or #number" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <select value={topic} onChange={(e) => setTopic(e.target.value)} aria-label="Topic">
          <option value="all">All topics</option>
          {groups.map((g) => (
            <option key={g} value={g}>
              {g}
            </option>
          ))}
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status">
          <option value="all">All</option>
          <option value="available">Available</option>
          <option value="picked">Picked</option>
          <option value="code">Has code</option>
        </select>
      </div>
      {user && (
        <p className="muted small step-hint">
          {canPick ? `You can pick ${perMember - mineThisWeek} more for Week ${week}.` : `Your ${perMember} papers for Week ${week} are picked.`} Change the week at the top.
        </p>
      )}
      <div className="catalog">
        {list.map((s) => {
          const picked = pickedBy(s);
          const by = picked ? users.find((u) => u.id === picked.userId)?.name || picked.name : null;
          const code = picked?.code || s.code;
          return (
            <article key={s.ref || s.title} className={`cat-item ${picked ? 'taken' : ''}`}>
              {s.ref ? <span className="paper-num">{s.ref}</span> : <span className="paper-num">+</span>}
              <div className="cat-main">
                <b className="cat-title">{s.title}</b>
                <div className="cat-meta">
                  {s.year && <span className="chip st-upcoming">{s.year}</span>}
                  <span className="muted small">{s.group}</span>
                  {picked ? (
                    <span className={`chip ${picked.userId === user?.id ? 'st-ok' : 'st-behind'}`}>
                      {picked.userId === user?.id ? 'Yours' : `Picked by ${by}`} · W{picked.week}
                    </span>
                  ) : (
                    <span className="chip st-done">Available</span>
                  )}
                </div>
                <div className="cat-links">
                  {s.link && (
                    <a href={s.link} target="_blank" rel="noopener noreferrer">
                      <ExternalLink size={13} /> Paper: {shortUrl(s.link)}
                    </a>
                  )}
                  {code ? (
                    <a href={code} target="_blank" rel="noopener noreferrer">
                      <Code size={13} /> Code: {shortUrl(code)}
                    </a>
                  ) : (
                    <span className="muted small">
                      <Code size={13} /> No code link yet
                    </span>
                  )}
                  {s.local && (
                    <span className="muted small">
                      <FolderOpen size={13} /> {s.local}
                    </span>
                  )}
                </div>
                {picked?.notes && <p className="cat-notes">“{picked.notes}”</p>}
              </div>
              {!picked && canPick && s.ref && (
                <button type="button" className="btn btn-soft sm" onClick={() => run(() => api('/board/papers', { method: 'POST', body: { ref: s.ref, week } }))}>
                  <Plus size={14} /> Pick for W{week}
                </button>
              )}
            </article>
          );
        })}
        {list.length === 0 && <p className="muted small">No paper matches these filters.</p>}
      </div>
    </Card>
  );
}

const TABS = [
  { key: 'selection', label: 'Selection', icon: Trophy, hint: 'This week: dataset vote and everyone’s papers' },
  { key: 'datasets', label: 'All datasets', icon: Database, hint: 'Info and links for every dataset' },
  { key: 'papers', label: 'All papers', icon: BookOpen, hint: 'Info and links for every paper' },
];

export default function Board() {
  const { user } = useAuth();
  const team = useTeam();
  const { users, board, reload } = team;
  const [run, error] = useAction(reload);
  const [picking, setPicking] = useState(false);
  const [params, setParams] = useSearchParams();
  const week = Math.min(WEEKS.length, Math.max(1, Number(params.get('week')) || boardWeek()));
  const tab = TABS.some((t) => t.key === params.get('tab')) ? params.get('tab') : 'selection';
  const setParam = (k, v) => {
    const next = new URLSearchParams(params);
    next.set(k, v);
    setParams(next, { replace: true });
  };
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

      <div className="board-tabs" role="tablist">
        {TABS.map(({ key, label, icon: Icon, hint }, i) => (
          <button key={key} type="button" role="tab" aria-selected={tab === key} className={tab === key ? 'on' : ''} onClick={() => setParam('tab', key)}>
            <span className="bt-num">{i + 1}</span>
            <Icon size={18} />
            <span className="bt-text">
              <b>{label}</b>
              <small>{hint}</small>
            </span>
          </button>
        ))}
      </div>

      {tab !== 'datasets' && (
        <div className="week-chips scroll" aria-label="Week">
          {WEEKS.map((w) => (
            <button key={w.week} type="button" className={`wchip ${w.week === week ? 'on' : ''} ${w.week === boardWeek() ? 'now' : ''}`} onClick={() => setParam('week', String(w.week))}>
              W{w.week}
              {board.datasets.some((d) => (d.chosenWeeks || []).includes(w.week)) && <span className="dot ok" />}
            </button>
          ))}
        </div>
      )}
      {error && <p className="banner warn">{error}</p>}
      {!user && <p className="banner info-static">Log in to vote, pick your papers and add code links.</p>}

      {tab === 'selection' && (
        <>
          <WeekGlance week={week} board={board} users={users} perMember={perMember} />

          <Card>
            <CardTitle icon={Database} right={<button type="button" className="link small" onClick={() => setParam('tab', 'datasets')}>All dataset details →</button>}>
              Vote for Week {week}’s dataset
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
                Vote for the ones you like for Week {week}, and agree in the team meeting.{' '}
                {user?.isLeader ? 'Then press “Choose” on the final one.' : 'The team leader then marks the choice.'}
              </p>
            )}
            <div className="ds-list">
              {datasets.map((d) => (
                <DatasetCard key={d._id} d={d} week={week} users={users} user={user} run={run} />
              ))}
            </div>
          </Card>

          <Card>
            <CardTitle icon={BookOpen} right={<button type="button" className="link small" onClick={() => setParam('tab', 'papers')}>All paper details →</button>}>
              Everyone’s papers for Week {week} ({weekPapers.length} of {totalSlots || 8})
            </CardTitle>
            <p className="muted small step-hint">Pick from the research plan list or add your own. Later, add the code link and a short note to each of your papers.</p>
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
        </>
      )}

      {tab === 'datasets' && <DatasetCatalog board={board} users={users} user={user} run={run} week={week} />}
      {tab === 'papers' && <PaperCatalog board={board} users={users} user={user} run={run} week={week} perMember={perMember} />}

      <PaperPicker open={picking} onClose={() => setPicking(false)} papers={board.papers} users={users} run={run} week={week} />
    </div>
  );
}
