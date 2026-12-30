import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Link, Navigate, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom';
import { api } from './api.js';

const AuthContext = createContext(null);
const useAuth = () => useContext(AuthContext);

function formatDate(value) {
  if (!value) return '';
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api('/auth/me')
      .then((data) => setUser(data.user))
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  const logout = useCallback(async () => {
    try {
      await api('/auth/logout', { method: 'POST' });
    } finally {
      setUser(null);
    }
  }, []);

  return <AuthContext.Provider value={{ user, setUser, loading, logout }}>{children}</AuthContext.Provider>;
}

function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <header className="nav">
      <div className="container nav-inner">
        <Link to="/" className="brand">
          <span className="brand-mark">E</span>
          <span>EventX</span>
        </Link>
        <nav className="nav-links" aria-label="Main">
          <Link to="/">Events</Link>
          <Link to="/dashboard">Dashboard</Link>
        </nav>
        <div className="nav-user">
          {user ? (
            <>
              <span className="nav-name" title={user.email}>
                {user.name}
              </span>
              <button type="button" className="btn btn-ghost btn-small" onClick={handleLogout}>
                Log out
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn btn-ghost btn-small">
                Log in
              </Link>
              <Link to="/register" className="btn btn-primary btn-small">
                Sign up
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

function EventsPage() {
  const [events, setEvents] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api('/events')
      .then((data) => setEvents(data.events))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <main>
      <section className="hero">
        <div className="container">
          <p className="eyebrow">Hackathon registration &amp; team management</p>
          <h1>Find your next hackathon. Build your team.</h1>
          <p className="hero-text">
            Browse open hackathons, register in a few seconds, and manage your team from one simple dashboard.
          </p>
          <div className="hero-actions">
            <a href="#events" className="btn btn-primary">
              Browse events
            </a>
            <Link to="/dashboard" className="btn btn-ghost">
              My dashboard
            </Link>
          </div>
        </div>
      </section>

      <section className="container section" id="events">
        <div className="section-head">
          <h2>Upcoming hackathons</h2>
          <p className="muted">{events.length} events open for registration</p>
        </div>

        {error && <div className="alert alert-error">{error}</div>}
        {loading && <p className="muted">Loading events…</p>}

        {!loading && !error && events.length === 0 && (
          <div className="empty">No events are open right now. Please check back soon.</div>
        )}

        <div className="grid">
          {events.map((event) => (
            <article className="card event-card" key={event.id}>
              <div className="card-top">
                <span className="badge">{event.mode}</span>
                <span className="muted small">{event.registered_count} registered</span>
              </div>
              <h3>{event.title}</h3>
              <p className="tagline">{event.tagline}</p>
              <dl className="meta">
                <div>
                  <dt>Date</dt>
                  <dd>{formatDate(event.date)}</dd>
                </div>
                <div>
                  <dt>Location</dt>
                  <dd>{event.location}</dd>
                </div>
                <div>
                  <dt>Team size</dt>
                  <dd>Up to {event.max_team_size}</dd>
                </div>
              </dl>
              {event.prize && <p className="prize">{event.prize}</p>}
              <Link to={`/events/${event.id}`} className="btn btn-primary btn-block">
                View &amp; register
              </Link>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}

function EventDetailPage() {
  const { id } = useParams();
  const { user, loading: authLoading } = useAuth();
  const [event, setEvent] = useState(null);
  const [registered, setRegistered] = useState(false);
  const [checking, setChecking] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [form, setForm] = useState({ college: '', phone: '', shirtSize: 'M' });
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const data = await api('/events');
        const found = data.events.find((e) => String(e.id) === String(id));
        if (!active) return;
        if (!found) {
          setLoadError('Event not found.');
        } else {
          setEvent(found);
        }
        if (user) {
          const mine = await api('/registrations');
          if (!active) return;
          setRegistered(mine.registrations.some((r) => String(r.event_id) === String(id)));
        }
      } catch (err) {
        if (active) setLoadError(err.message);
      } finally {
        if (active) setChecking(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [id, user]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setSaving(true);
    try {
      await api('/registrations', {
        method: 'POST',
        body: { eventId: Number(id), college: form.college, phone: form.phone, shirtSize: form.shirtSize },
      });
      setRegistered(true);
      setMessage('You are registered. Go to your dashboard to create or join a team.');
    } catch (err) {
      if (err.message.toLowerCase().includes('already registered')) setRegistered(true);
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (checking) {
    return (
      <main className="container section">
        <p className="muted">Loading event…</p>
      </main>
    );
  }

  if (loadError || !event) {
    return (
      <main className="container section">
        <div className="alert alert-error">{loadError || 'Event not found.'}</div>
        <Link to="/" className="btn btn-ghost">
          Back to events
        </Link>
      </main>
    );
  }

  return (
    <main className="container section narrow">
      <Link to="/" className="back-link">
        ← All events
      </Link>
      <article className="card detail-card">
        <div className="card-top">
          <span className="badge">{event.mode}</span>
          <span className="muted small">{event.registered_count} registered</span>
        </div>
        <h1>{event.title}</h1>
        <p className="tagline">{event.tagline}</p>
        <p className="detail-desc">{event.description}</p>
        <dl className="meta meta-wide">
          <div>
            <dt>Date</dt>
            <dd>{formatDate(event.date)}</dd>
          </div>
          <div>
            <dt>Location</dt>
            <dd>{event.location}</dd>
          </div>
          <div>
            <dt>Team size</dt>
            <dd>Up to {event.max_team_size} members</dd>
          </div>
          {event.prize && (
            <div>
              <dt>Prize</dt>
              <dd>{event.prize}</dd>
            </div>
          )}
        </dl>
      </article>

      <section className="card form-card">
        <h2>Register for this event</h2>
        {!authLoading && !user && (
          <>
            <p className="muted">You need an account to register. It takes less than a minute.</p>
            <div className="row-actions">
              <Link to="/login" className="btn btn-primary">
                Log in
              </Link>
              <Link to="/register" className="btn btn-ghost">
                Create account
              </Link>
            </div>
          </>
        )}

        {user && registered && (
          <>
            <div className="alert alert-success">You are registered for this event.</div>
            {message && <p className="muted">{message}</p>}
            <Link to="/dashboard" className="btn btn-primary">
              Manage my team
            </Link>
          </>
        )}

        {user && !registered && (
          <form onSubmit={handleSubmit} className="form">
            <div className="field">
              <label htmlFor="college">College or organization</label>
              <input
                id="college"
                type="text"
                value={form.college}
                onChange={(e) => setForm({ ...form, college: e.target.value })}
                placeholder="e.g. Vellore Institute of Technology"
                required
              />
            </div>
            <div className="field">
              <label htmlFor="phone">Phone number</label>
              <input
                id="phone"
                type="tel"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="e.g. 9876543210"
                required
              />
            </div>
            <div className="field">
              <label htmlFor="shirtSize">T-shirt size</label>
              <select
                id="shirtSize"
                value={form.shirtSize}
                onChange={(e) => setForm({ ...form, shirtSize: e.target.value })}
              >
                {['XS', 'S', 'M', 'L', 'XL', 'XXL'].map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
            </div>
            {error && <div className="alert alert-error">{error}</div>}
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Registering…' : 'Confirm registration'}
            </button>
          </form>
        )}
      </section>
    </main>
  );
}

function AuthPage({ mode }) {
  const isRegister = mode === 'register';
  const { user, setUser } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  if (user && !saving) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const payload = isRegister
        ? { name: form.name, email: form.email, password: form.password }
        : { email: form.email, password: form.password };
      const data = await api(isRegister ? '/auth/register' : '/auth/login', { method: 'POST', body: payload });
      setUser(data.user);
      navigate(location.state?.from || '/dashboard', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="container section narrow">
      <div className="card form-card auth-card">
        <h1>{isRegister ? 'Create your EventX account' : 'Welcome back'}</h1>
        <p className="muted">
          {isRegister ? 'Sign up to register for hackathons and manage your teams.' : 'Log in to see your registrations and teams.'}
        </p>
        <form onSubmit={handleSubmit} className="form">
          {isRegister && (
            <div className="field">
              <label htmlFor="name">Full name</label>
              <input
                id="name"
                type="text"
                autoComplete="name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Your name"
                required
              />
            </div>
          )}
          <div className="field">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="you@example.com"
              required
            />
          </div>
          <div className="field">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              autoComplete={isRegister ? 'new-password' : 'current-password'}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder={isRegister ? 'At least 6 characters' : 'Your password'}
              minLength={6}
              required
            />
          </div>
          {error && <div className="alert alert-error">{error}</div>}
          <button type="submit" className="btn btn-primary btn-block" disabled={saving}>
            {saving ? 'Please wait…' : isRegister ? 'Create account' : 'Log in'}
          </button>
        </form>
        <p className="muted small auth-switch">
          {isRegister ? (
            <>
              Already have an account? <Link to="/login">Log in</Link>
            </>
          ) : (
            <>
              New to EventX? <Link to="/register">Create an account</Link>
            </>
          )}
        </p>
      </div>
    </main>
  );
}

function TeamCard({ team, userId, onChanged }) {
  const isOwner = team.owner_id === userId;
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [newName, setNewName] = useState(team.name);

  const call = async (method, body, successNotice) => {
    setError('');
    setNotice('');
    setBusy(true);
    try {
      await api(`/teams/${team.id}`, { method, body });
      if (successNotice) setNotice(successNotice);
      await onChanged();
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    } finally {
      setBusy(false);
    }
  };

  const addMember = async (e) => {
    e.preventDefault();
    const ok = await call('PATCH', { action: 'addMember', email }, 'Member added to the team.');
    if (ok) setEmail('');
  };

  const removeMember = async (member) => {
    await call('PATCH', { action: 'removeMember', userId: member.id }, `${member.name} was removed from the team.`);
  };

  const rename = async (e) => {
    e.preventDefault();
    const ok = await call('PATCH', { action: 'rename', name: newName }, 'Team name updated.');
    if (ok) setRenaming(false);
  };

  const deleteTeam = async () => {
    setError('');
    setNotice('');
    setBusy(true);
    try {
      await api(`/teams/${team.id}`, { method: 'DELETE' });
      await onChanged();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  const full = team.members.length >= team.max_team_size;

  return (
    <article className="card team-card">
      <div className="card-top">
        <span className="badge badge-soft">{team.event_title}</span>
        <span className="muted small">
          {team.members.length} / {team.max_team_size} members
        </span>
      </div>
      {renaming ? (
        <form onSubmit={rename} className="inline-form">
          <input value={newName} onChange={(e) => setNewName(e.target.value)} aria-label="Team name" required minLength={3} />
          <button type="submit" className="btn btn-primary btn-small" disabled={busy}>
            Save
          </button>
          <button type="button" className="btn btn-ghost btn-small" onClick={() => setRenaming(false)}>
            Cancel
          </button>
        </form>
      ) : (
        <h3>{team.name}</h3>
      )}
      <p className="muted small">Event date: {formatDate(team.event_date)}</p>

      <ul className="members">
        {team.members.map((member) => (
          <li key={member.id}>
            <span className="avatar" aria-hidden="true">
              {member.name.charAt(0).toUpperCase()}
            </span>
            <span className="member-info">
              <strong>{member.name}</strong>
              {member.id === userId && <span className="you"> (you)</span>}
              <span className="muted small block">{member.email}</span>
            </span>
            {member.role === 'owner' && <span className="badge badge-soft">Owner</span>}
            {isOwner && member.id !== userId && (
              <button type="button" className="btn btn-danger-ghost btn-small" onClick={() => removeMember(member)} disabled={busy}>
                Remove
              </button>
            )}
          </li>
        ))}
      </ul>

      {isOwner ? (
        <>
          <form onSubmit={addMember} className="inline-form">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Add member by email"
              aria-label="Member email"
              required
              disabled={full}
            />
            <button type="submit" className="btn btn-primary btn-small" disabled={busy || full}>
              Add
            </button>
          </form>
          {full && <p className="muted small">The team is full.</p>}
          <div className="row-actions">
            <button type="button" className="btn btn-ghost btn-small" onClick={() => setRenaming(true)} disabled={busy}>
              Rename team
            </button>
            <button type="button" className="btn btn-danger-ghost btn-small" onClick={deleteTeam} disabled={busy}>
              Delete team
            </button>
          </div>
        </>
      ) : (
        <p className="muted small">Only the team owner can add, remove or rename members.</p>
      )}

      {error && <div className="alert alert-error">{error}</div>}
      {notice && <div className="alert alert-success">{notice}</div>}
    </article>
  );
}

function DashboardPage() {
  const { user } = useAuth();
  const [registrations, setRegistrations] = useState([]);
  const [teams, setTeams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [teamDrafts, setTeamDrafts] = useState({});
  const [teamErrors, setTeamErrors] = useState({});
  const [creatingFor, setCreatingFor] = useState(null);

  const load = useCallback(async () => {
    try {
      const [regs, teamData] = await Promise.all([api('/registrations'), api('/teams')]);
      setRegistrations(regs.registrations);
      setTeams(teamData.teams);
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const teamForEvent = (eventId) => teams.find((t) => t.event_id === eventId);

  const createTeam = async (eventId) => {
    const name = (teamDrafts[eventId] || '').trim();
    if (name.length < 3) {
      setTeamErrors({ ...teamErrors, [eventId]: 'Team name must be at least 3 characters.' });
      return;
    }
    setTeamErrors({ ...teamErrors, [eventId]: '' });
    setCreatingFor(eventId);
    try {
      await api('/teams', { method: 'POST', body: { eventId, name } });
      setTeamDrafts({ ...teamDrafts, [eventId]: '' });
      await load();
    } catch (err) {
      setTeamErrors({ ...teamErrors, [eventId]: err.message });
    } finally {
      setCreatingFor(null);
    }
  };

  if (loading) {
    return (
      <main className="container section">
        <p className="muted">Loading your dashboard…</p>
      </main>
    );
  }

  return (
    <main className="container section">
      <div className="section-head">
        <div>
          <p className="eyebrow">Participant dashboard</p>
          <h1>Hi, {user.name.split(' ')[0]}</h1>
          <p className="muted">See your registrations and manage your teams.</p>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <section className="dashboard-section">
        <h2>My registrations</h2>
        {registrations.length === 0 ? (
          <div className="empty">
            You have not registered for any event yet.{' '}
            <Link to="/">Browse hackathons</Link>
          </div>
        ) : (
          <div className="stack">
            {registrations.map((reg) => {
              const team = teamForEvent(reg.event_id);
              return (
                <article className="card reg-card" key={reg.id}>
                  <div className="reg-main">
                    <div>
                      <div className="card-top">
                        <span className="badge">{reg.event_mode}</span>
                        <span className="badge badge-success">Registered</span>
                      </div>
                      <h3>{reg.event_title}</h3>
                      <p className="muted small">
                        {formatDate(reg.event_date)} · {reg.event_location} · {reg.college}
                      </p>
                      <p className="muted small">
                        T-shirt: {reg.shirt_size} · Phone: {reg.phone}
                      </p>
                    </div>
                    <div className="reg-actions">
                      {team ? (
                        <span className="muted small">
                          Team: <strong>{team.name}</strong>
                        </span>
                      ) : (
                        <Link to={`/events/${reg.event_id}`} className="btn btn-ghost btn-small">
                          View event
                        </Link>
                      )}
                    </div>
                  </div>
                  {!team && (
                    <div className="team-create">
                      <label htmlFor={`team-${reg.event_id}`} className="small muted">
                        You are not in a team yet. Create one for this event:
                      </label>
                      <form
                        className="inline-form"
                        onSubmit={(e) => {
                          e.preventDefault();
                          createTeam(reg.event_id);
                        }}
                      >
                        <input
                          id={`team-${reg.event_id}`}
                          type="text"
                          placeholder="Team name"
                          value={teamDrafts[reg.event_id] || ''}
                          onChange={(e) => setTeamDrafts({ ...teamDrafts, [reg.event_id]: e.target.value })}
                        />
                        <button type="submit" className="btn btn-primary btn-small" disabled={creatingFor === reg.event_id}>
                          {creatingFor === reg.event_id ? 'Creating…' : 'Create team'}
                        </button>
                      </form>
                      {teamErrors[reg.event_id] && (
                        <div className="alert alert-error">{teamErrors[reg.event_id]}</div>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className="dashboard-section">
        <h2>My teams</h2>
        {teams.length === 0 ? (
          <div className="empty">You are not part of any team yet. Create a team from a registration above.</div>
        ) : (
          <div className="grid">
            {teams.map((team) => (
              <TeamCard key={team.id} team={team} userId={user.id} onChanged={load} />
            ))}
          </div>
        )}
      </section>
    </main>
  );
}

function RequireAuth({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <main className="container section"><p className="muted">Loading…</p></main>;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return children;
}

function Footer() {
  return (
    <footer className="footer">
      <div className="container footer-inner">
        <span>EventX — Hackathon registration &amp; team management</span>
        <span className="muted small">Built with React, Node.js and Turso (SQLite/libSQL)</span>
      </div>
    </footer>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <div className="app">
        <Navbar />
        <Routes>
          <Route path="/" element={<EventsPage />} />
          <Route path="/events/:id" element={<EventDetailPage />} />
          <Route path="/login" element={<AuthPage mode="login" />} />
          <Route path="/register" element={<AuthPage mode="register" />} />
          <Route
            path="/dashboard"
            element={
              <RequireAuth>
                <DashboardPage />
              </RequireAuth>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        <Footer />
      </div>
    </AuthProvider>
  );
}
