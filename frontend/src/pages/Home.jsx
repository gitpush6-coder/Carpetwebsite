import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Compass, Shield, Award, Sparkles, CheckCircle2 } from 'lucide-react';
import ProductCard from '../components/ProductCard';
import CategoryCard from '../components/CategoryCard';
import Loading from '../components/Loading';
import { getCatalogFallbackNotice, productService } from '../services/productService';
import api from '../services/api';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { HOMEPAGE_CONTENT_DEFAULTS } from '../data/storefrontDefaults.js';
import './Home.css';

const DEFAULT_HOMEPAGE_CONTENT = HOMEPAGE_CONTENT_DEFAULTS;

const Home = () => {
  useDocumentTitle('Handcrafted Oriental & Silk Carpets');
  const [featuredProducts, setFeaturedProducts] = useState([]);
  const [collections, setCollections] = useState([]);
  const [homeContent, setHomeContent] = useState(DEFAULT_HOMEPAGE_CONTENT);
  const [loading, setLoading] = useState(true);
  const [productError, setProductError] = useState('');
  const [categoryError, setCategoryError] = useState('');
  const [catalogNotice, setCatalogNotice] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const sectionStyle = (key) => {
    const settings = (homeContent.homeSectionSettings || HOMEPAGE_CONTENT_DEFAULTS.homeSectionSettings)
      .find((item) => item.key === key);
    return { display: settings?.visible === false ? 'none' : undefined, order: settings?.order ?? 0 };
  };

  useEffect(() => {
    let active = true;

    const fetchHomeData = async () => {
      setLoading(true);
      setProductError('');
      setCategoryError('');

      const [featuredResult, categoriesResult, contentResult] = await Promise.allSettled([
        productService.getFeaturedProducts(),
        productService.getCollections(),
        api.get('/storefront/homepage'),
      ]);

      if (!active) return;

      setCatalogNotice(getCatalogFallbackNotice());

      if (featuredResult.status === 'rejected') {
        console.error('Error fetching featured products:', featuredResult.reason);
        setProductError('Featured carpets are temporarily unavailable.');
      } else {
        setFeaturedProducts(featuredResult.value.slice(0, 6));
      }

      if (categoriesResult.status === 'fulfilled') {
        setCollections(categoriesResult.value);
      } else {
        console.error('Error fetching categories:', categoriesResult.reason);
        setCategoryError('Collections are temporarily unavailable.');
      }

      if (contentResult.status === 'fulfilled') {
        setHomeContent({ ...DEFAULT_HOMEPAGE_CONTENT, ...(contentResult.value.data?.data || {}) });
      } else {
        console.error('Error fetching homepage content:', contentResult.reason);
      }

      setLoading(false);
    };

    fetchHomeData();
    return () => {
      active = false;
    };
  }, [reloadKey]);

  return (
    <div className="home-page" style={{ display: 'flex', flexDirection: 'column' }}>
      {/* 1. Hero Section */}
      <section className="hero-section" style={sectionStyle('hero')}>
        <div className="hero-background-media">
          <img
            src={homeContent.heroImage || DEFAULT_HOMEPAGE_CONTENT.heroImage}
            alt="Handcrafted Silk Carpet Masterpiece"
            className="hero-img"
          />
          <div className="hero-overlay"></div>
        </div>

        <div className="container hero-container">
          <div className="hero-content fade-in">
            <span className="hero-eyebrow">
              <Sparkles size={14} className="hero-sparkle" />
              {homeContent.heroEyebrow}
            </span>
            <h1 className="hero-title">
              {homeContent.heroTitle}
            </h1>
            <p className="hero-subtitle">
              {homeContent.heroSubtitle}
            </p>
            <div className="hero-actions">
              <Link to="/products" className="btn btn-gold hero-cta-primary">
                {homeContent.primaryCtaLabel} <ArrowRight size={18} />
              </Link>
              <Link to="/about" className="btn btn-outline-white hero-cta-secondary">
                {homeContent.secondaryCtaLabel}
              </Link>
            </div>

            {/* Factual Craftsmanship Attributes */}
            <div className="hero-metrics">
              {(homeContent.heroMetrics || []).map((metric, index) => <React.Fragment key={`${metric.value}-${metric.label}`}>
                {index > 0 && <div className="metric-divider"></div>}
                <div className="metric-box"><span className="metric-number">{metric.value}</span><span className="metric-label">{metric.label}</span></div>
              </React.Fragment>)}
            </div>
          </div>
        </div>
      </section>

      {/* Philosophy / Value Pillars */}
      <section className="heritage-strip" style={sectionStyle('valuePillars')}>
        <div className="container strip-grid">
          {(homeContent.valuePillars || []).map((pillar, index) => {
            const icons = [Award, Compass, Shield];
            const PillarIcon = icons[index % icons.length];
            return <div className="strip-item" key={pillar.title}><PillarIcon className="strip-icon" size={24} />
              <div><h3>{pillar.title}</h3><p>{pillar.description}</p></div>
            </div>;
          })}
        </div>
      </section>

      {/* 2. Featured Categories Section */}
      <section className="categories-section" style={sectionStyle('collections')}>
        <div className="container">
          {catalogNotice && <p className="catalog-sync-warning" role="status">{catalogNotice}</p>}
          <div className="section-header">
            <span className="section-tag">Curated Collections</span>
            <h2 className="section-title">{homeContent.categoryHeading}</h2>
            <p className="section-subtitle">
              {homeContent.categoryDescription}
            </p>
          </div>

          <div className="categories-grid">
            {categoryError && collections.length === 0 ? (
              <p role="alert">
                {categoryError}{' '}
                <button className="btn btn-primary" onClick={() => setReloadKey((key) => key + 1)}>
                  Try Again
                </button>
              </p>
            ) : collections.length > 0 ? (
              collections.map((collection) => (
                <CategoryCard
                  key={collection.id}
                  category={collection}
                  filterParam="collection"
                />
              ))
            ) : (
              <p>No collections are configured in the catalog yet.</p>
            )}
          </div>
        </div>
      </section>

      {/* 3. Featured Carpets Section */}
      <section className="featured-section" style={sectionStyle('featured')}>
        <div className="container">
          <div className="featured-header-row">
            <div>
              <span className="section-tag">
                Gallery Selection
              </span>
              <h2 className="section-title">{homeContent.featuredHeading}</h2>
            </div>
            <Link to="/products" className="view-all-link">
              Explore Complete Catalog <ArrowRight size={18} />
            </Link>
          </div>

          {loading && featuredProducts.length === 0 ? (
            <Loading message="Fetching Masterpiece Catalog..." />
          ) : productError && featuredProducts.length === 0 ? (
            <p role="alert">
              {productError}{' '}
              <button className="btn btn-primary" onClick={() => setReloadKey((key) => key + 1)}>
                Try Again
              </button>
            </p>
          ) : featuredProducts.length === 0 ? (
            <p>No featured carpets are currently available.</p>
          ) : (
            <div className="products-grid">
              {featuredProducts.map((prod) => (
                <ProductCard key={prod.id} product={prod} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 4. Artisan & Story Section */}
      <section className="atelier-spotlight" style={sectionStyle('spotlight')}>
        <div className="container spotlight-container">
          <div className="spotlight-image-col">
            <img
              src={homeContent.spotlightImage}
              alt="Artisan hand-knotting silk carpet on loom"
              className="spotlight-img"
            />
            <div className="spotlight-floating-card">
              <span className="badge badge-gold">{homeContent.spotlightBadge}</span>
              <p className="floating-text">{homeContent.spotlightFloatingText}</p>
            </div>
          </div>

          <div className="spotlight-text-col">
            <span className="section-tag">{homeContent.spotlightEyebrow}</span>
            <h2 className="spotlight-heading">{homeContent.spotlightHeading}</h2>
            <p className="spotlight-description">{homeContent.spotlightDescription}</p>
            <ul className="spotlight-perks">
              {(homeContent.spotlightPerks || []).map((perk) => <li key={perk}><CheckCircle2 size={20} className="perk-check" /><span>{perk}</span></li>)}
            </ul>
            <Link to="/contact" className="btn btn-primary spotlight-btn">
              Inquire About Custom Services
            </Link>
          </div>
        </div>
      </section>

      {/* 5. Call-to-Action Section */}
      <section className="home-cta-section" style={sectionStyle('cta')}>
        <div className="container">
          <div className="home-cta-box">
            <span className="section-tag" style={{ color: 'var(--color-gold-light)' }}>
              {homeContent.ctaEyebrow}
            </span>
            <h2 className="home-cta-heading">{homeContent.ctaHeading}</h2>
            <p className="home-cta-text">
              {homeContent.ctaDescription}
            </p>
            <div className="home-cta-actions">
              <Link to="/products" className="btn btn-gold">
                Browse All Carpets <ArrowRight size={18} />
              </Link>
              <Link to="/contact" className="btn btn-outline-white">
                Contact Our Team
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

export default Home;
