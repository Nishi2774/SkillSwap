import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import Avatar from './Avatar';
import NotificationBell from './NotificationBell';

export default function Navbar() {
  const { user, logout } = useAuth();
  const { unreadMessages } = useSocket();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = () => setMenuOpen(false);
  const onLogout = () => { logout(); navigate('/'); };
  const role = user?.role || 'student';
  const displayName = role === 'organisation' ? (user.organisation?.name || user.name) : user?.name;
  const chatLink = (
    <NavLink to="/chat" className="nav-chat">
      Chat{unreadMessages > 0 && <span className="count-badge inline">{unreadMessages}</span>}
    </NavLink>
  );
  return (
    <header className="navbar">
      <Link to="/" className="brand" onClick={closeMenu}><span className="brand-mark">⇄</span> SkillSwap</Link>
      <button className="icon-btn nav-toggle" aria-label={menuOpen ? 'Close menu' : 'Open menu'}
        aria-expanded={menuOpen} onClick={() => setMenuOpen((v) => !v)}>{menuOpen ? '✕' : '☰'}</button>
      <nav className={`nav-links ${menuOpen ? 'open' : ''}`} onClick={closeMenu}>
        {user ? (
          <>
            {role === 'student' && (
              <>
                <NavLink to="/browse">Explore</NavLink>
                <NavLink to="/dashboard">Dashboard</NavLink>
                <NavLink to="/challenges">Challenges</NavLink>
                <NavLink to="/my-applications">My Applications</NavLink>
                <NavLink to="/sessions">Sessions</NavLink>
                <NavLink to="/projects">Projects</NavLink>
                <NavLink to="/communities">Communities</NavLink>
                <NavLink to="/wallet" className="nav-wallet" title="Skill credit balance">
                  🪙 {user.creditBalance ?? 0}
                </NavLink>
                {chatLink}
                <NavLink to="/profile">Profile</NavLink>
              </>
            )}
            {role === 'organisation' && (
              <>
                <NavLink to="/challenges">Challenges</NavLink>
                <NavLink to="/organisation">Organisation dashboard</NavLink>
                <NavLink to="/organisations">Organisations</NavLink>
                <span className="nav-wallet" title="Skill credit balance">🪙 {user.creditBalance ?? 0}</span>
                {chatLink}
              </>
            )}
            {role === 'admin' && (
              <>
                <NavLink to="/admin">Admin</NavLink>
                <NavLink to="/challenges">Challenges</NavLink>
                <NavLink to="/organisations">Organisations</NavLink>
                {chatLink}
              </>
            )}
            <NotificationBell />
            <span className="nav-user"><Avatar user={user} size={34} /><span className="nav-user-name">{displayName}</span></span>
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
