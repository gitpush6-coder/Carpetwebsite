import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Facebook, Instagram, Linkedin, Youtube } from 'lucide-react';
import { productService } from '../services/productService';
import api from '../services/api';
import { CONTACT_CONTENT_DEFAULTS } from '../data/storefrontDefaults.js';
import './Footer.css';

const socialProfiles = [
  { name: 'Instagram', Icon: Instagram },
  { name: 'Facebook', Icon: Facebook },
  { name: 'YouTube', Icon: Youtube },
  { name: 'LinkedIn', Icon: Linkedin },
  { name: 'Pinterest' },
];
const socialIconByName = Object.fromEntries(socialProfiles.map((profile) => [profile.name.toLowerCase(), profile.Icon]));

const Footer = () => {
  const [socialNotice, setSocialNotice] = useState('');
  const [categories, setCategories] = useState([]);
  const [settings, setSettings] = useState(CONTACT_CONTENT_DEFAULTS);

  useEffect(() => {
    let active = true;
    productService
      .getCategories()
      .then((items) => {
        if (active) setCategories(items);
      })
      .catch((error) => {
        console.error('Failed to load footer categories:', error);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (import.meta.env.VITE_CATALOG_SOURCE !== 'api') return undefined;
    let active = true;
    api.get('/storefront/contact').then(({ data }) => {
      if (active) setSettings({ ...CONTACT_CONTENT_DEFAULTS, ...(data?.data || {}) });
    }).catch((error) => console.error('Failed to load footer settings:', error.message));
    return () => { active = false; };
  }, []);

  const linkGroups = [
    {
      title: 'Quick Links',
      links: [
        { label: 'Home', to: '/' },
        { label: 'About', to: '/about' },
        { label: 'Products', to: '/products' },
        { label: 'Contact', to: '/contact' },
      ],
    },
    {
      title: 'Shop Categories',
      links: categories.map((category) => ({
        label: category.name,
        to: `/products?category=${encodeURIComponent(category.slug)}`,
      })),
    },
    {
      title: 'Customer Support',
      links: [
        { label: 'My Account', to: '/login' },
        { label: 'My Orders', to: '/contact', ariaLabel: 'Contact us about an order' },
        { label: 'Cart', to: '/cart' },
        { label: 'FAQs', to: '/contact' },
      ],
    },
    {
      title: 'Policies',
      links: [
        { label: 'Shipping', to: '/contact' },
        { label: 'Returns', to: '/contact' },
        { label: 'Privacy', to: '/about' },
        { label: 'Terms', to: '/about' },
      ],
    },
  ];

  const handleSocialClick = (name) => {
    setSocialNotice(`No verified ${name} profile URL is configured for this store.`);
  };

  return (
    <footer className="footer-wrapper">
      <div className="footer-main">
        <div className="container">
          <div className="footer-intro">
            <div className="footer-brand">
                <Link to="/" className="footer-brand-name">{settings.footerBrand}</Link>
              <p className="footer-desc">{settings.footerDescription}</p>
            </div>

            <div className="footer-contact-social">
              <section className="footer-contact" aria-labelledby="footer-contact-heading">
                <h2 className="footer-heading" id="footer-contact-heading">Contact</h2>
                <p>{settings.footerContactDescription}</p>
                <Link to="/contact" className="footer-contact-link">
                  Contact Us <ArrowUpRight size={16} aria-hidden="true" />
                </Link>
              </section>

              <section className="footer-social" aria-labelledby="footer-social-heading">
                <h2 className="footer-heading" id="footer-social-heading">Follow Us</h2>
                <div className="footer-social-links">
                  {settings.footerSocialProfiles.length ? settings.footerSocialProfiles.map(({ name, url }) => {
                    const Icon = socialIconByName[name.toLowerCase()];
                    return <a key={name} href={url} target="_blank" rel="noreferrer" className="footer-social-button" aria-label={`Visit our ${name} profile`} title={name}>
                      {Icon ? <Icon size={18} strokeWidth={1.8} aria-hidden="true" /> : <span>{name.slice(0, 1).toUpperCase()}</span>}
                    </a>;
                  }) : socialProfiles.map(({ name, Icon }) => (
                    <button
                      key={name}
                      type="button"
                      className="footer-social-button"
                      aria-label={`${name} profile link is not configured`}
                      title={`${name} profile link is not configured`}
                      onClick={() => handleSocialClick(name)}
                    >
                      {Icon ? (
                        <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
                      ) : (
                        <span className="footer-pinterest-mark" aria-hidden="true">P</span>
                      )}
                    </button>
                  ))}
                </div>
                <p className="footer-social-note" aria-live="polite">
                  {socialNotice || (settings.footerSocialProfiles.length ? '' : 'Social profile links are not configured yet.')}
                </p>
              </section>
            </div>
          </div>

          <nav className="footer-link-groups" aria-label="Footer navigation">
            {linkGroups.map(({ title, links }) => (
              <section className="footer-link-group" key={title}>
                <h2 className="footer-heading">{title}</h2>
                <ul className="footer-links">
                  {links.map(({ label, to, ariaLabel }) => (
                    <li key={label}>
                      <Link to={to} aria-label={ariaLabel}>{label}</Link>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </nav>
        </div>
      </div>

      <div className="footer-bottom">
        <div className="container footer-bottom-content">
          <p>&copy; {new Date().getFullYear()} Carpet Shop. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
