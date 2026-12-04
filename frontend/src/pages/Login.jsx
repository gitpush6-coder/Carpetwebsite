import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowRight, Eye, EyeOff, Lock, Mail, ShieldCheck, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import api from '../services/api';
import './Auth.css';

const Login = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();
  const isAdminLogin = new URLSearchParams(location.search).get('redirect') === 'admin';
  useDocumentTitle(isAdminLogin ? 'Admin Sign In' : 'Client Sign In');

  const [formData, setFormData] = useState({ email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [validationErrors, setValidationErrors] = useState({});
  const [serverError, setServerError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const validate = () => {
    const errors = {};
    const email = formData.email.trim();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!email) {
      errors.email = 'Email address is required.';
    } else if (!emailRegex.test(email)) {
      errors.email = 'Please provide a valid email address.';
    }

    if (!formData.password) {
      errors.password = 'Password is required.';
    }

    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormData((previous) => ({ ...previous, [name]: value }));
    setServerError(null);

    if (validationErrors[name]) {
      setValidationErrors((previous) => {
        const updated = { ...previous };
        delete updated[name];
        return updated;
      });
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!validate()) return;

    setSubmitting(true);
    setServerError(null);

    try {
      const response = await api.post('/auth/login', {
        email: formData.email.trim(),
        password: formData.password,
      });

      const authData = response.data?.success ? response.data?.data : null;
      if (authData?.user && typeof authData.token === 'string') {
        const { user, token } = authData;
        if (isAdminLogin && user.role !== 'admin') {
          setServerError('This account does not have administrator access.');
          return;
        }
        login(user, token);
        const redirect = new URLSearchParams(location.search).get('redirect');
        navigate(redirect === 'admin' ? '/admin' : redirect === 'checkout' ? '/checkout' : '/');
      } else {
        setServerError('Unexpected response from server. Please try again.');
      }
    } catch (error) {
      setServerError(
        error.response?.data?.message ||
          'Unable to connect to the authentication server. Please try again later.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="container auth-container">
        <div className="auth-card">
          <div className="auth-header">
            <span className="section-tag">
              <Sparkles size={13} style={{ display: 'inline', marginRight: '3px' }} />
              {isAdminLogin ? 'Administrator Access' : 'Client Access'}
            </span>
            <h1 className="auth-title">{isAdminLogin ? 'Admin Sign In' : 'Welcome Back'}</h1>
            <p className="auth-subtitle">
              {isAdminLogin
                ? 'Sign in with an existing administrator account to open the Admin Panel.'
                : 'Sign in to manage your profile, saved designs, and consultations.'}
            </p>
          </div>

          {serverError && (
            <div className="auth-error-banner" role="alert">
              <AlertCircle size={16} style={{ flexShrink: 0 }} />
              <span>{serverError}</span>
            </div>
          )}

          {Object.keys(validationErrors).length > 0 && !serverError && (
            <div className="auth-error-banner" role="alert">
              <AlertCircle size={16} style={{ flexShrink: 0 }} />
              <span>Please correct the errors indicated below.</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="auth-form" noValidate>
            <div className="form-group">
              <label htmlFor="email">Email Address *</label>
              <div className="input-with-icon">
                <Mail size={18} className="input-icon" />
                <input
                  type="email"
                  id="email"
                  name="email"
                  required
                  autoComplete="email"
                  placeholder="client@example.com"
                  value={formData.email}
                  onChange={handleChange}
                  className={validationErrors.email ? 'input-error' : ''}
                  disabled={submitting}
                />
              </div>
              {validationErrors.email && (
                <span className="field-error-text">{validationErrors.email}</span>
              )}
            </div>

            <div className="form-group">
              <label htmlFor="password">Password *</label>
              <div className="input-with-icon">
                <Lock size={18} className="input-icon" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  id="password"
                  name="password"
                  required
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={formData.password}
                  onChange={handleChange}
                  className={validationErrors.password ? 'input-error' : ''}
                  disabled={submitting}
                />
                <button
                  type="button"
                  className="password-toggle-btn"
                  onClick={() => setShowPassword((shown) => !shown)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              {validationErrors.password && (
                <span className="field-error-text">{validationErrors.password}</span>
              )}
            </div>

            <button
              type="submit"
              className="btn btn-primary auth-submit-btn"
              disabled={submitting}
            >
              {submitting ? 'Signing In...' : 'Sign In'} <ArrowRight size={18} />
            </button>
          </form>

          {!isAdminLogin && (
            <div className="auth-switch-note">
              <span>New to Sultan Carpet Gallery?</span>{' '}
              <Link to={`/register${location.search}`} className="switch-link">
                Create an Account
              </Link>
            </div>
          )}

          <div className="auth-security-seal">
            <ShieldCheck size={16} className="seal-icon" />
            <span>Encrypted Authentication & Data Protection</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;
