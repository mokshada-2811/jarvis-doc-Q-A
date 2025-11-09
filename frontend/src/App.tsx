import { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, NavLink, useLocation, useNavigate } from 'react-router-dom';
import Landing from './pages/Landing';
import Chat from './pages/Chat';
import Upload from './pages/Upload';
import './styles.css';

function LayoutWrapper({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();
  const hideSidebar = location.pathname === '/'; // Hide sidebar on Landing page

  // Theme: "dark" | "light"
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    const saved = localStorage.getItem('jarvis-theme') as 'dark' | 'light' | null;
    return saved || 'dark';
  });

  // User info (from Google OAuth)
  const [user, setUser] = useState<any>(() => {
    const saved = localStorage.getItem('jarvis-user');
    return saved ? JSON.parse(saved) : null;
  });

  // Apply theme
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('jarvis-theme', theme);
  }, [theme]);

  const toggleTheme = () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'));

  // Sign out handler
  const handleSignOut = () => {
    localStorage.removeItem('jarvis-user');
    setUser(null);
    navigate('/'); // Redirect to landing
  };

  return (
    <div className={`layout ${theme} ${hideSidebar ? 'no-sidebar' : ''}`}>
      {/* Sidebar */}
      {!hideSidebar && (
        <nav className="sidebar">
          <h2 className="logo">🤖 Jarvis</h2>

          <NavLink
            to="/chat"
            end
            className={({ isActive }) => (isActive ? 'navlink active' : 'navlink')}
          >
            💬 Chat
          </NavLink>

          <NavLink
            to="/upload"
            className={({ isActive }) => (isActive ? 'navlink active' : 'navlink')}
          >
            📂 Upload
          </NavLink>

          <button className="theme-toggle" onClick={toggleTheme} title="Toggle theme">
            {theme === 'dark' ? '☀️ Light' : '🌙 Dark'}
          </button>

          {/* User info */}
          {user && (
            <div className="user-info">
              <div className="user-card">
                <img src={user.photoURL} alt="user" className="user-avatar" />
                <div className="user-details">
                  <div className="user-name">{user.displayName}</div>
                  <div className="user-email">{user.email}</div>
                </div>
              </div>
              <button className="signout-btn" onClick={handleSignOut}>
                🚪 Sign Out
              </button>
            </div>
          )}
        </nav>
      )}

      {/* Main content area */}
      <main className="main">{children}</main>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <LayoutWrapper>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/chat" element={<Chat />} />
          <Route path="/upload" element={<Upload />} />
        </Routes>
      </LayoutWrapper>
    </BrowserRouter>
  );
}
