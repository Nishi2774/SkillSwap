import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import Avatar from './Avatar';
import NotificationBell from './NotificationBell';

// Student-first navigation: Discover, Sessions, Projects and Communities are
// the product. Organisation challenges live under a secondary "Opportunities"
// menu because they are an optional extension, not the core exchange.
export default function Navbar() {
  const { user, logout } = useAuth();
  const { unreadMessages } = useSocket();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [oppOpen, setOppOpen] = useState(false);
  const oppRef = useRef(null);
  const closeMenu = () => { setMenuOpen(false); setOppOpen(false); };
  const onLogout = () => { logout(); navigate('/'); };
  const role = user?.role || 'student';
  const displayName = role === 'organisation' ? (user.organisation?.name || user.name) : user?.name;

  useEffect(() => {
    if (!oppOpen) return undefined;
    const onDocClick = (e) => { if (!oppRef.current?.contains(e.target)) setOppOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') setOppOpen(false); };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [oppOpen]);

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
      <nav
        className={`nav-links ${menuOpen ? 'open' : ''}`}
        onClick={(e) => { if (e.target.closest('a')) closeMenu(); }}
      >
        {user ? (
          <>
            {role === 'student' && (
              <>
                <NavLink to="/browse">Discover</NavLink>
                <NavLink to="/dashboard">Dashboard</NavLink>
                <NavLink to="/sessions">Sessions</NavLink>
                <NavLink to="/projects">Projects</NavLink>
                <NavLink to="/communities">Communities</NavLink>
                <NavLink to="/outcomes">My Outcomes</NavLink>
                <div className="nav-dropdown" ref={oppRef}>
                  <button
                    type="button"
                    className="nav-dropdown-btn"
                    aria-haspopup="true"
                    aria-expanded={oppOpen}
                    onClick={() => setOppOpen((v) => !v)}
                  >
                    Opportunities <span aria-hidden="true">{oppOpen ? '▴' : '▾'}</span>
                  </button>
                  {oppOpen && (
                    <div className="nav-dropdown-menu" role="menu" aria-label="Opportunities">
                      <NavLink to="/challenges" role="menuitem">Challenges</NavLink>
                      <NavLink to="/organisations" role="menuitem">Organisations</NavLink>
                      <NavLink to="/my-applications" role="menuitem">My Applications</NavLink>
                    </div>
                  )}
                </div>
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
            <Link to="/register" className="btn btn-primary btn-small">Join as a student</Link>
          </>
        )}
      </nav>
    </header>
  );
}
