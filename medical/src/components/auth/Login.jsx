import React, { useState, useId } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

export default function Login() {
  useDocumentTitle('Sign In');
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const emailId = useId();
  const passwordId = useId();
  const errorId = useId();

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setIsSubmitting(true);

    try {
      const user = await login({ email: email.trim(), password });
      toast.success(`Welcome back, ${user.name}!`);

      const redirectFrom = location.state?.from;
      if (user.role === 'admin') {
        navigate(redirectFrom?.startsWith('/admin') ? redirectFrom : '/admin', { replace: true });
      } else if (user.role === 'store') {
        navigate(redirectFrom?.startsWith('/store') ? redirectFrom : '/store', { replace: true });
      } else {
        navigate(redirectFrom && !redirectFrom.startsWith('/admin') && !redirectFrom.startsWith('/store') ? redirectFrom : '/', {
          replace: true,
        });
      }
    } catch (err) {
      setError(err.message || 'Unable to sign in. Please check your credentials.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main id="main-content" className="cp-auth-page">
      <section className="cp-auth-visual" aria-label="CarePulse overview">
        <div className="cp-auth-visual__content">
          <div className="cp-auth-badge">
            <ShieldCheck size={18} aria-hidden="true" />
            <span>Secure Healthcare Portal</span>
          </div>
          <h2>
            Care<span>Pulse</span>
          </h2>
          <p>
            One unified platform for patients, doctors, administrators, and partner medical stores.
            Your role is detected automatically upon sign-in.
          </p>
        </div>
      </section>

      <section className="cp-auth-form-panel">
        <form
          className="cp-auth-form"
          onSubmit={handleLogin}
          aria-describedby={error ? errorId : undefined}
        >
          <h1>Sign In</h1>
          <p className="cp-auth-subtitle">Enter your CarePulse account credentials to continue.</p>

          {error && (
            <div id={errorId} role="alert" className="cp-alert cp-alert--error">
              {error}
            </div>
          )}

          <div className="cp-field">
            <label htmlFor={emailId}>
              Email address <span aria-hidden="true">*</span>
            </label>
            <input
              id={emailId}
              name="email"
              type="email"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="name@example.com"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (error) setError('');
              }}
              aria-invalid={Boolean(error)}
              required
            />
          </div>

          <div className="cp-field">
            <label htmlFor={passwordId}>
              Password <span aria-hidden="true">*</span>
            </label>
            <div className="cp-password-input">
              <input
                id={passwordId}
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (error) setError('');
                }}
                aria-invalid={Boolean(error)}
                required
              />
              <button
                type="button"
                className="cp-password-toggle"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-pressed={showPassword}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            className="cp-btn cp-btn--primary cp-btn--full"
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Signing in…' : 'Sign In to Account'}
          </button>

          <p className="cp-auth-footer">
            Don&apos;t have an account? <Link to="/signup">Create a patient account</Link>
          </p>
        </form>
      </section>
    </main>
  );
}
