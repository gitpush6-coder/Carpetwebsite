import React, { useState, useEffect } from 'react';
import { Link, NavLink, useNavigate, useLocation } from 'react-router-dom';
import { ShoppingBag, User, Menu, X, Search, Sparkles, PhoneCall } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import './Navbar.css';

const Navbar = () => {
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { cartCount } = useCart();
  const { user, logout, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  // Handle scroll effect
  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Close mobile menu on route change
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  // Close mobile menu on screen resize to desktop
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 900) {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const closeMobileMenu = () => {
    setMobileMenuOpen(false);
  };

  return (
    <>
      {/* Top Announcement Bar */}
      <div className="announcement-bar">
        <div className="container announcement-content">
          <span className="announcement-text">
            <Sparkles size={14} className="announcement-icon" />
            Curators of Authentic Persian, Kashmiri & Silk Hand-Knotted Masterpieces
          </span>
          <div className="announcement-links">
            <Link to="/contact" className="announcement-link">
              <PhoneCall size={12} /> Client Inquiries & Consultations
            </Link>
          </div>
        </div>
      </div>

      {/* Main Navigation Header */}
      <header className={`navbar-header ${isScrolled ? 'scrolled' : ''}`}>
        <div className="container navbar-container">
          {/* Mobile Menu Button */}
          <button
            className="mobile-toggle-btn"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-nav-drawer"
          >
            {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
          </button>

          {/* Brand Logo */}
          <Link to="/" className="navbar-logo" onClick={closeMobileMenu}>
            <span className="logo-badge">Hand-Knotted Rugs</span>
            <span className="logo-title">SULTAN</span>
            <span className="logo-subtitle">CARPET ATELIER</span>
          </Link>

          {/* Desktop Nav Links */}
          <nav className="desktop-nav" aria-label="Desktop Navigation">
            <NavLink
              to="/"
              className={({ isActive }) =>
                `nav-link ${isActive ? 'active' : ''}`
              }
            >
              Home
            </NavLink>
            <NavLink
              to="/products"
              className={({ isActive }) =>
                `nav-link ${isActive ? 'active' : ''}`
              }
            >
              All Carpets
            </NavLink>
            <NavLink
              to="/about"
              className={({ isActive }) =>
                `nav-link ${isActive ? 'active' : ''}`
              }
            >
              Our Heritage
            </NavLink>
            <NavLink
              to="/contact"
              className={({ isActive }) =>
                `nav-link ${isActive ? 'active' : ''}`
              }
            >
              Bespoke & Contact
            </NavLink>
          </nav>

          {/* Action Utilities */}
          <div className="navbar-actions">
            <button
              className="action-icon-btn"
              onClick={() => {
                closeMobileMenu();
                navigate('/products');
              }}
              title="Search Carpets"
              aria-label="Search Carpets"
            >
              <Search size={19} />
            </button>

            {isAuthenticated ? (
              <div className="user-dropdown-container">
                <button
                  className="action-icon-btn user-btn"
                  onClick={() => navigate('/cart')}
                  title={`Signed in as ${user.name || user.email}`}
                  aria-label="User Account"
                >
                  <User size={19} />
                  <span className="user-indicator"></span>
                </button>
                <div className="user-dropdown-menu">
                  <span className="user-name-display">{user.name || user.email}</span>
                  <button onClick={logout} className="logout-btn">
                    Sign Out
                  </button>
                </div>
              </div>
            ) : (
              <Link to="/login" className="action-icon-btn" title="Sign In" aria-label="Sign In">
                <User size={19} />
              </Link>
            )}

            <Link to="/cart" className="action-icon-btn cart-btn" title="View Cart" aria-label="View Cart">
              <ShoppingBag size={20} />
              {cartCount > 0 && <span className="cart-badge">{cartCount}</span>}
            </Link>
          </div>
        </div>

        {/* Mobile Slide-down Drawer */}
        {mobileMenuOpen && (
          <>
            <div className="mobile-drawer-overlay" onClick={closeMobileMenu}></div>
            <div id="mobile-nav-drawer" className="mobile-nav-drawer">
              <div className="container mobile-nav-content">
                <NavLink
                  to="/"
                  className={({ isActive }) => `mobile-nav-link ${isActive ? 'active' : ''}`}
                  onClick={closeMobileMenu}
                >
                  Home
                </NavLink>
                <NavLink
                  to="/products"
                  className={({ isActive }) => `mobile-nav-link ${isActive ? 'active' : ''}`}
                  onClick={closeMobileMenu}
                >
                  Browse Carpets
                </NavLink>
                <NavLink
                  to="/about"
                  className={({ isActive }) => `mobile-nav-link ${isActive ? 'active' : ''}`}
                  onClick={closeMobileMenu}
                >
                  Our Heritage & Craft
                </NavLink>
                <NavLink
                  to="/contact"
                  className={({ isActive }) => `mobile-nav-link ${isActive ? 'active' : ''}`}
                  onClick={closeMobileMenu}
                >
                  Contact & Consultations
                </NavLink>

                <div className="mobile-auth-section">
                  {isAuthenticated ? (
                    <div className="mobile-logged-in-bar">
                      <span className="mobile-user-greeting">Signed in as <strong>{user.name || user.email}</strong></span>
                      <button
                        onClick={() => {
                          logout();
                          closeMobileMenu();
                        }}
                        className="btn btn-outline btn-sm mobile-auth-btn"
                      >
                        Sign Out
                      </button>
                    </div>
                  ) : (
                    <div className="mobile-auth-buttons">
                      <Link
                        to="/login"
                        className="btn btn-outline btn-sm mobile-auth-btn"
                        onClick={closeMobileMenu}
                      >
                        Sign In
                      </Link>
                      <Link
                        to="/register"
                        className="btn btn-primary btn-sm mobile-auth-btn"
                        onClick={closeMobileMenu}
                      >
                        Register
                      </Link>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </>
        )}
      </header>
    </>
  );
};

export default Navbar;
