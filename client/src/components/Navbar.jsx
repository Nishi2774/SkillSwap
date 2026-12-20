import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  return (
    <header className="navbar">
      <Link to="/" className="brand"><span className="brand-mark">⇄</span> SkillSwap</Link>
      <nav className="nav-links">
        {user ? (
          <>
            <NavLink to="/browse">Browse students</NavLink>
            <NavLink to="/dashboard">Dashboard</NavLink>
            <NavLink to="/profile">Profile</NavLink>
            <span className="nav-user">{user.name}</span>
            <button className="btn btn-ghost btn-small" onClick={() => { logout(); navigate('/'); }}>Log out</button>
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
