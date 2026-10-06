import { useState } from 'react';
import { Check, Pencil, Plus, Trash2, X } from 'lucide-react';
import { Html } from './ui.jsx';

function TaskText({ item }) {
  return item.html ? <Html className="step-text" html={item.html} /> : <span className="step-text">{item.text}</span>;
}

/**
 * A list of tickable tasks.
 * canManage(item) → show edit / delete for that item (own tasks, or team tasks for the leader).
 */
export function TaskList({ items, doneMap = {}, onToggle, busy, readOnly, canManage, onEdit, onDelete, numbered = true }) {
  const [editing, setEditing] = useState(null);
  const [draft, setDraft] = useState('');

  const startEdit = (item) => {
    setEditing(item.id);
    setDraft(item.text);
  };
  const saveEdit = async (item) => {
    const text = draft.trim();
    if (text && text !== item.text) await onEdit(item, text);
    setEditing(null);
  };

  return (
    <ol className="steps">
      {items.map((item, i) => {
        const checked = !!doneMap[item.id];
        const manage = !readOnly && canManage?.(item);
        if (editing === item.id) {
          return (
            <li key={item.id} className="editing">
              <form
                className="task-edit"
                onSubmit={(e) => {
                  e.preventDefault();
                  saveEdit(item);
                }}
              >
                <input value={draft} maxLength={300} onChange={(e) => setDraft(e.target.value)} autoFocus />
                <button className="icon-btn" aria-label="Save">
                  <Check size={16} />
                </button>
                <button type="button" className="icon-btn" onClick={() => setEditing(null)} aria-label="Cancel">
                  <X size={16} />
                </button>
              </form>
            </li>
          );
        }
        const content = (
          <>
            <span className={`tick ${checked ? 'on' : ''}`}>{checked ? <Check size={15} strokeWidth={3} /> : numbered ? i + 1 : ''}</span>
            <span className="task-body">
              {item.kind === 'team' && <span className="task-kind team">Team task</span>}
              {item.badge && <span className="carried-tag">{item.badge}</span>}
              <TaskText item={item} />
            </span>
          </>
        );
        return (
          <li key={item.id} className={`${checked ? 'done' : ''} ${manage ? 'has-actions' : ''}`}>
            {readOnly || !onToggle ? (
              <div className="step-btn static">{content}</div>
            ) : (
              <button type="button" className="step-btn" aria-pressed={checked} disabled={busy === item.id} onClick={() => onToggle(item, !checked)}>
                {content}
              </button>
            )}
            {manage && (
              <span className="task-actions">
                <button type="button" className="icon-btn sm" onClick={() => startEdit(item)} aria-label="Edit task">
                  <Pencil size={14} />
                </button>
                <button
                  type="button"
                  className="icon-btn sm"
                  onClick={() => window.confirm('Delete this task?') && onDelete(item)}
                  aria-label="Delete task"
                >
                  <Trash2 size={14} />
                </button>
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
}

export function AddTask({ placeholder, onAdd, label = 'Add' }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    const t = text.trim();
    if (!t) return;
    setBusy(true);
    setError('');
    try {
      await onAdd(t);
      setText('');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <form className="add-task" onSubmit={submit}>
      <input value={text} maxLength={300} onChange={(e) => setText(e.target.value)} placeholder={placeholder} />
      <button className="btn btn-soft sm" disabled={busy || !text.trim()}>
        <Plus size={15} /> {label}
      </button>
      {error && <p className="form-error">{error}</p>}
    </form>
  );
}
