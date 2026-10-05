import { useMemo } from 'react';
import { AtSign, Handshake } from 'lucide-react';
import { connectionsFor, KIND_LABEL } from '../lib/connections.js';
import { MEMBER, SHORT } from '../lib/workbook.js';
import { Avatar, Card, CardTitle } from './ui.jsx';

/** Who this member must talk to this week, and why (hand-offs and shared work from the workbook). */
export default function Connections({ memberKey, week, users, onMessage }) {
  const groups = useMemo(() => connectionsFor(memberKey, week), [memberKey, week]);
  if (!groups.length) {
    return (
      <Card>
        <CardTitle icon={Handshake}>Team connections · W{week}</CardTitle>
        <p className="muted small">No hand-offs or shared tasks with teammates this week. You can work on your own.</p>
      </Card>
    );
  }
  return (
    <Card>
      <CardTitle icon={Handshake} right={<span className="muted small">{groups.length} teammate{groups.length > 1 ? 's' : ''}</span>}>
        Team connections · W{week}
      </CardTitle>
      <p className="muted small conn-intro">Work that depends on a teammate. Talk early so nobody waits.</p>
      <div className="conn-list">
        {groups.map(({ member, items }) => {
          const mate = users.find((u) => u.member === member);
          const name = mate?.name || `${member.toUpperCase()} · ${SHORT[member]}`;
          return (
            <div key={member} className={`conn b-${member}`}>
              <div className="conn-head">
                <Avatar name={mate?.name || member.toUpperCase()} member={member} size={36} />
                <div className="conn-name">
                  <b>{name}</b>
                  <small className="muted">{MEMBER[member].role}</small>
                </div>
                {mate && (
                  <button type="button" className="btn btn-soft sm" onClick={() => onMessage(mate)}>
                    <AtSign size={14} /> Message
                  </button>
                )}
              </div>
              <ul>
                {items.map((it, i) => (
                  <li key={i}>
                    <span className={`kind k-${it.kind}`}>{KIND_LABEL[it.kind]}</span>
                    <span>
                      <small className="muted">{it.label}: </small>
                      {it.text}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
