import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import Avatar from './Avatar';
import NotificationBell from './NotificationBell';

export default function Navbar() {
  const { user, logout } = useAuth();
  const { unreadMessages } = useSocket();
  const navigate = useNavigate();
  const onLogout = () => { logout(); navigate('/'); };
  return (
    <header className="navbar">
      <Link to="/" className="brand"><span className="brand-mark">⇄</span> SkillSwap</Link>
      <nav className="nav-links">
        {user ? (
          <>
            <NavLink to="/browse">Explore</NavLink>
            <NavLink to="/dashboard">Dashboard</NavLink>
            <NavLink to="/chat" className="nav-chat">
              Chat{unreadMessages > 0 && <span className="count-badge inline">{unreadMessages}</span>}
            </NavLink>
            <NavLink to="/profile">Profile</NavLink>
            <NotificationBell />
            <span className="nav-user"><Avatar user={user} size={34} /><span className="nav-user-name">{user.name}</span></span>
            <button className="btn btn-ghost btn-small" onClick={onLogout}>Log out</button>
          </>
        ) : (
          <>
            <NavLink to="/login">Log in</NavLink>
            <Link to="/register" className="btn btn-primary btn-small">Get started</Link>
          </>
        )}
      </nav>
    </header>
  );
}
