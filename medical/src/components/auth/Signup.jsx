import React, { useState, useId } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Eye, EyeOff, Check } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

export default function Signup() {
  useDocumentTitle('Create Account');
  const { signup } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    gender: 'male',
    dob: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const nameId = useId();
  const phoneId = useId();
  const dobId = useId();
  const genderId = useId();
  const emailId = useId();
  const passwordId = useId();
  const passwordHintId = useId();
  const errorId = useId();

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (error) setError('');
  };

  const handleSignup = async (e) => {
    e.preventDefault();
    setError('');

    if (formData.password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }

    setIsSubmitting(true);
    try {
      await signup({
        ...formData,
        name: formData.name.trim(),
        email: formData.email.trim(),
        phone: formData.phone.trim(),
      });
      toast.success('Account created. You can now sign in.');
      navigate('/login');
    } catch (err) {
      setError(err.message || 'Registration failed. Please check your details.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main id="main-content" className="cp-auth-page">
      <section className="cp-auth-visual" aria-label="Patient registration">
        <div className="cp-auth-visual__content">
          <div className="cp-auth-visual__kicker">
            <span className="cp-pulse-dot" aria-hidden="true" />
            <span>Patient registration</span>
          </div>
          <h2>Create your CarePulse patient profile</h2>
          <p>
            Search visiting specialists by disease, compare fees and distance, book confirmed time
            slots, and download pharmacy-branded PDF prescriptions anytime.
          </p>
          <ul className="cp-auth-visual__list">
            <li>
              <Check size={15} strokeWidth={1.5} aria-hidden="true" />
              <span>Instant slot booking with live countdown & Google Maps directions</span>
            </li>
            <li>
              <Check size={15} strokeWidth={1.5} aria-hidden="true" />
              <span>Digital PDF prescriptions stored safely in your account</span>
            </li>
          </ul>
        </div>
      </section>

      <section className="cp-auth-form-panel">
        <form
          className="cp-auth-form cp-auth-form--wide"
          onSubmit={handleSignup}
          aria-describedby={error ? errorId : undefined}
        >
          <h1>Create account</h1>
          <p className="cp-auth-subtitle">Register as a CarePulse patient.</p>

          {error && (
            <div id={errorId} role="alert" className="cp-alert cp-alert--error">
              {error}
            </div>
          )}

          <div className="cp-field-row">
            <div className="cp-field">
              <label htmlFor={nameId}>
                Full name <span aria-hidden="true">*</span>
              </label>
              <input
                id={nameId}
                name="name"
                type="text"
                autoComplete="name"
                placeholder="e.g. Ranadhir Das"
                value={formData.name}
                onChange={handleChange}
                minLength={2}
                required
              />
            </div>

            <div className="cp-field">
              <label htmlFor={phoneId}>
                Phone number <span aria-hidden="true">*</span>
              </label>
              <input
                id={phoneId}
                name="phone"
                type="tel"
                autoComplete="tel"
                placeholder="+91 9876543210"
                value={formData.phone}
                onChange={handleChange}
                required
              />
            </div>
          </div>

          <div className="cp-field-row">
            <div className="cp-field">
              <label htmlFor={dobId}>
                Date of birth <span aria-hidden="true">*</span>
              </label>
              <input
                id={dobId}
                name="dob"
                type="date"
                autoComplete="bday"
                max={new Date().toISOString().split('T')[0]}
                value={formData.dob}
                onChange={handleChange}
                required
              />
            </div>

            <div className="cp-field">
              <label htmlFor={genderId}>Gender</label>
              <select
                id={genderId}
                name="gender"
                value={formData.gender}
                onChange={handleChange}
              >
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
              </select>
            </div>
          </div>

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
              placeholder="email@example.com"
              value={formData.email}
              onChange={handleChange}
              required
            />
          </div>

          <div className="cp-field">
            <label htmlFor={passwordId}>
              Password <span aria-hidden="true">*</span>
            </label>
            <span id={passwordHintId} className="cp-field-hint">
              Minimum 8 characters.
            </span>
            <div className="cp-password-input">
              <input
                id={passwordId}
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                aria-describedby={passwordHintId}
                placeholder="At least 8 characters"
                value={formData.password}
                onChange={handleChange}
                minLength={8}
                required
              />
              <button
                type="button"
                className="cp-password-toggle"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-pressed={showPassword}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? (
                  <EyeOff size={17} strokeWidth={1.5} aria-hidden="true" />
                ) : (
                  <Eye size={17} strokeWidth={1.5} aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <button
            type="submit"
            className="cp-btn cp-btn--primary cp-btn--full"
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Creating account…' : 'Create account'}
          </button>

          <p className="cp-auth-footer">
            Already have an account? <Link to="/login">Sign in</Link>
          </p>
        </form>
      </section>
    </main>
  );
}
