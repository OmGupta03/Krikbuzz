import { useCallback, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "./style.css";

async function api(path, options = {}) {
  const response = await fetch(path, {
    credentials: "include",
    cache: "no-store",
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });
  const body = await response.json();
  if (!response.ok) throw body;
  return body;
}

function navigate(path) {
  window.history.pushState({}, "", path);
  window.dispatchEvent(new PopStateEvent("popstate"));
}

function PasswordInput({ label, value, onChange, name, autoComplete }) {
  const [visible, setVisible] = useState(false);
  return (
    <label className="field">
      <span>{label}</span>
      <div className="password-wrap">
        <input
          name={name}
          type={visible ? "text" : "password"}
          value={value}
          onChange={onChange}
          autoComplete={autoComplete}
          required
        />
        <button
          type="button"
          className="show-password"
          aria-label={visible ? "Hide password" : "Show password"}
          onClick={() => setVisible((current) => !current)}
        >
          {visible ? "Hide" : "Show"}
        </button>
      </div>
    </label>
  );
}

function AuthLayout({ title, subtitle, children }) {
  return (
    <main className="auth-page">
      <section className="auth-brand" aria-label="Krikbuzz Live">
        <a
          href="/"
          onClick={(event) => {
            event.preventDefault();
            navigate("/");
          }}
        >
          <i aria-hidden="true">K</i> Krikbuzz <b>Live</b>
        </a>
        <div>
          <p className="label">CRICKET MATCH CENTRE</p>
          <h1>
            {title}
            <span>.</span>
          </h1>
          <p className="summary">{subtitle}</p>
        </div>
      </section>
      <section className="auth-panel">
        <div className="auth-card">{children}</div>
      </section>
    </main>
  );
}

function LoginPage({ onLogin }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const body = await api("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      onLogin(body.data);
      navigate("/");
    } catch (caught) {
      setError(caught.error?.message || "Unable to log in");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to follow matches and join the fan experience."
    >
      <h2>Log in</h2>
      <form onSubmit={submit} noValidate>
        <label className="field">
          <span>Email address</span>
          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
            autoComplete="email"
          />
        </label>
        <PasswordInput
          label="Password"
          name="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          autoComplete="current-password"
        />
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <button className="primary" type="submit" disabled={loading}>
          {loading ? "Signing in..." : "Log in"}
        </button>
      </form>
      <p className="switch-link">
        New to Krikbuzz?{" "}
        <button type="button" onClick={() => navigate("/register")}>
          Create an account
        </button>
      </p>
    </AuthLayout>
  );
}

function RegisterPage({ onLogin }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError("");
    if (password !== confirm) return setError("Passwords do not match");
    setLoading(true);
    try {
      await api("/api/auth/register", {
        method: "POST",
        body: JSON.stringify({ name, email, password }),
      });
      const body = await api("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      onLogin(body.data);
      navigate("/");
    } catch (caught) {
      setError(caught.error?.message || "Unable to create account");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout
      title="Join the match"
      subtitle="Create a fan account for predictions, chat and match updates."
    >
      <h2>Create account</h2>
      <form onSubmit={submit}>
        <label className="field">
          <span>Full name</span>
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            minLength="2"
            maxLength="100"
            required
            autoComplete="name"
          />
        </label>
        <label className="field">
          <span>Email address</span>
          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
            autoComplete="email"
          />
        </label>
        <PasswordInput
          label="Password"
          name="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          autoComplete="new-password"
        />
        <PasswordInput
          label="Confirm password"
          name="confirmPassword"
          value={confirm}
          onChange={(event) => setConfirm(event.target.value)}
          autoComplete="new-password"
        />
        <p className="password-rule">
          Use 10+ characters with uppercase, lowercase and a number.
        </p>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <button className="primary" type="submit" disabled={loading}>
          {loading ? "Creating account..." : "Create account"}
        </button>
      </form>
      <p className="switch-link">
        Already registered?{" "}
        <button type="button" onClick={() => navigate("/login")}>
          Log in
        </button>
      </p>
    </AuthLayout>
  );
}

function App() {
  const [auth, setAuth] = useState({
    user: null,
    accessToken: null,
    loading: true,
  });
  const [path, setPath] = useState(window.location.pathname);

  useEffect(() => {
    const updatePath = () => setPath(window.location.pathname);
    window.addEventListener("popstate", updatePath);
    return () => window.removeEventListener("popstate", updatePath);
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function restore() {
      try {
        const refreshed = await api("/api/auth/refresh", { method: "POST" });
        if (!cancelled)
          setAuth({
            user: refreshed.data.user,
            accessToken: refreshed.data.accessToken,
            loading: false,
          });
      } catch {
        if (!cancelled)
          setAuth({ user: null, accessToken: null, loading: false });
      }
    }
    restore();
    return () => {
      cancelled = true;
    };
  }, []);

  const onLogin = useCallback((data) => {
    setAuth({ user: data.user, accessToken: data.accessToken, loading: false });
  }, []);

  async function logout() {
    await api("/api/auth/logout", {
      method: "POST",
      headers: { Authorization: `Bearer ${auth.accessToken}` },
    }).catch(() => {});
    setAuth({ user: null, accessToken: null, loading: false });
    navigate("/");
  }

  if (auth.loading)
    return <main className="loading">Restoring session...</main>;
  if (path === "/login") return <LoginPage onLogin={onLogin} />;
  if (path === "/register") return <RegisterPage onLogin={onLogin} />;

  return (
    <main className="site">
      <header>
        <a
          href="/"
          onClick={(event) => {
            event.preventDefault();
            navigate("/");
          }}
        >
          <i aria-hidden="true">K</i> Krikbuzz <b>Live</b>
        </a>
        <nav>
          {auth.user ? (
            <>
              <span className="role">{auth.user.role}</span>
              {auth.user.role === "admin" && (
                <button type="button" onClick={() => navigate("/admin")}>
                  Admin
                </button>
              )}
              <button type="button" onClick={logout}>
                Log out
              </button>
            </>
          ) : (
            <button type="button" onClick={() => navigate("/login")}>
              Log in
            </button>
          )}
        </nav>
      </header>
      {path === "/admin" ? (
        auth.user?.role === "admin" ? (
          <section className="protected">
            <h1>Admin dashboard</h1>
            <p>Authorized admin area.</p>
          </section>
        ) : (
          <section className="protected">
            <h1>Access denied</h1>
            <p>This area is available to administrators only.</p>
          </section>
        )
      ) : (
        <section className="home">
          <p className="label">CRICKET MATCH CENTRE</p>
          <h1>
            Matchday<span>.</span>
          </h1>
          <p className="summary">
            Scores and ball-by-ball updates, straight from the pitch.
          </p>
          {auth.user && <p className="welcome">Welcome, {auth.user.name}</p>}
        </section>
      )}
    </main>
  );
}

createRoot(document.getElementById("root")).render(<App />);
