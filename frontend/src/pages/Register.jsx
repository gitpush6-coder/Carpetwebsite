import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Lock, Mail, User, ArrowRight, Sparkles, ShieldCheck, Eye, EyeOff, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import api from '../services/api';
import './Auth.css';

const Register = () => {
  useDocumentTitle('Create Client Profile');
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();

  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    password: '',
    confirmPassword: '',
    newsletter: true,
  });

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [validationErrors, setValidationErrors] = useState({});
  const [serverError, setServerError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState(null);

  const validate = () => {
    const errors = {};
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!formData.fullName.trim()) {
      errors.fullName = 'Full name is required.';
    } else if (formData.fullName.trim().length < 2) {
      errors.fullName = 'Full name must be at least 2 characters.';
    } else if (formData.fullName.trim().length > 80) {
      errors.fullName = 'Full name cannot exceed 80 characters.';
    }

    if (!formData.email.trim()) {
      errors.email = 'Email address is required.';
    } else if (!emailRegex.test(formData.email.trim())) {
      errors.email = 'Please provide a valid email format (e.g. name@domain.com).';
    }

    if (!formData.password) {
      errors.password = 'Password is required.';
    } else if (formData.password.length < 6) {
      errors.password = 'Password must be at least 6 characters.';
    }

    if (!formData.confirmPassword) {
      errors.confirmPassword = 'Confirmation password is required.';
    } else if (formData.password !== formData.confirmPassword) {
      errors.confirmPassword = 'Passwords do not match.';
    }

    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
    setServerError(null);

    if (validationErrors[name]) {
      setValidationErrors((prev) => {
        const copy = { ...prev };
        delete copy[name];
        return copy;
      });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    setSubmitting(true);
    setServerError(null);

    try {
      const response = await api.post('/auth/register', {
        name: formData.fullName.trim(),
        email: formData.email.trim(),
        password: formData.password,
        confirmPassword: formData.confirmPassword,
      });

      const authData = response.data?.success ? response.data?.data : null;
      if (authData?.user && typeof authData.token === 'string') {
        const { user, token } = authData;
        login(user, token);
        setStatusMessage('Your client profile has been registered. Welcome.');
        setTimeout(() => {
          navigate(new URLSearchParams(location.search).get('redirect') === 'checkout' ? '/checkout' : '/');
        }, 700);
      } else {
        setServerError('Unexpected response from server. Please try again.');
      }
    } catch (err) {
      const message =
        err.response?.data?.message ||
        'Unable to connect to the authentication server. Please try again later.';
      setServerError(message);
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
              Registration
            </span>
            <h1 className="auth-title">Create Client Profile</h1>
            <p className="auth-subtitle">
              Register to save favorite carpet designs and track your custom consultation requests.
            </p>
          </div>

          {statusMessage && (
            <div className="auth-success-banner">
              {statusMessage}
            </div>
          )}

          {serverError && (
            <div className="auth-error-banner">
              <AlertCircle size={16} style={{ flexShrink: 0 }} />
              <span>{serverError}</span>
            </div>
          )}

          {Object.keys(validationErrors).length > 0 && !serverError && (
            <div className="auth-error-banner">
              <AlertCircle size={16} style={{ flexShrink: 0 }} />
              <span>Please correct the errors indicated below.</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="auth-form" noValidate>
            <div className="form-group">
              <label htmlFor="fullName">Full Name *</label>
              <div className="input-with-icon">
                <User size={18} className="input-icon" />
                <input
                  type="text"
                  id="fullName"
                  name="fullName"
                  required
                  placeholder="e.g. Julian Sterling"
                  value={formData.fullName}
                  onChange={handleChange}
                  className={validationErrors.fullName ? 'input-error' : ''}
                  disabled={submitting}
                />
              </div>
              {validationErrors.fullName && (
                <span className="field-error-text">{validationErrors.fullName}</span>
              )}
            </div>

            <div className="form-group">
              <label htmlFor="email">Email Address *</label>
              <div className="input-with-icon">
                <Mail size={18} className="input-icon" />
                <input
                  type="email"
                  id="email"
                  name="email"
                  required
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
                  placeholder="At least 6 characters"
                  value={formData.password}
                  onChange={handleChange}
                  className={validationErrors.password ? 'input-error' : ''}
                  disabled={submitting}
                />
                <button
                  type="button"
                  className="password-toggle-btn"
                  onClick={() => setShowPassword(!showPassword)}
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

            <div className="form-group">
              <label htmlFor="confirmPassword">Confirm Password *</label>
              <div className="input-with-icon">
                <Lock size={18} className="input-icon" />
                <input
                  type={showConfirmPassword ? 'text' : 'password'}
                  id="confirmPassword"
                  name="confirmPassword"
                  required
                  placeholder="Re-enter your password"
                  value={formData.confirmPassword}
                  onChange={handleChange}
                  className={validationErrors.confirmPassword ? 'input-error' : ''}
                  disabled={submitting}
                />
                <button
                  type="button"
                  className="password-toggle-btn"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                  tabIndex={-1}
                >
                  {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              {validationErrors.confirmPassword && (
                <span className="field-error-text">{validationErrors.confirmPassword}</span>
              )}
            </div>

            <div className="auth-options">
              <label className="remember-me">
                <input
                  type="checkbox"
                  name="newsletter"
                  checked={formData.newsletter}
                  onChange={handleChange}
                />
                <span>Receive updates when newly loomed pieces are added</span>
              </label>
            </div>

            <button
              type="submit"
              className="btn btn-primary auth-submit-btn"
              disabled={submitting}
            >
              {submitting ? 'Registering...' : 'Register Profile'} <ArrowRight size={18} />
            </button>
          </form>

          <div className="auth-switch-note">
            <span>Already have an account?</span>{' '}
            <Link to={`/login${location.search}`} className="switch-link">
              Sign In
            </Link>
          </div>

          <div className="auth-security-seal">
            <ShieldCheck size={16} className="seal-icon" />
            <span>Encrypted Authentication & Data Protection</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Register;
