import { resolveAvatar } from '../services/api';
// Profile photo with an initials fallback; optional online dot.
export default function Avatar({ user, size=56, showOnline=false, online=false }) {
  const initials = (user?.name || '?').split(' ').map((w) => w[0]).slice(0,2).join('').toUpperCase();
  return (
    <span className="avatar-wrap" style={{ width:size, height:size }}>
      {user?.avatarUrl
        ? <img className="avatar-img" src={resolveAvatar(user.avatarUrl)} alt={user.name} />
        : <span className="avatar-fallback" style={{ fontSize:size*0.36 }}>{initials}</span>}
      {showOnline && <span className={`presence-dot ${online ? 'online' : ''}`} role="img" aria-label={online ? 'Online' : 'Offline'} />}
    </span>
  );
}
