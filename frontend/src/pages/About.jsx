import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Compass, Feather, Layers, Palette, Sparkles } from 'lucide-react';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import api from '../services/api';
import { HERITAGE_CONTENT_DEFAULTS } from '../data/storefrontDefaults.js';
import './About.css';

const processIcons = [Layers, Compass, Feather, Palette];

const About = () => {
  const [content, setContent] = useState(HERITAGE_CONTENT_DEFAULTS);
  useDocumentTitle('About Traditional Carpet Craftsmanship & Heritage');

  useEffect(() => {
    if (import.meta.env.VITE_CATALOG_SOURCE !== 'api') return undefined;
    let active = true;
    api.get('/storefront/heritage').then(({ data }) => {
      if (active) setContent({ ...HERITAGE_CONTENT_DEFAULTS, ...(data?.data || {}) });
    }).catch((error) => console.error('Unable to load heritage content:', error.message));
    return () => { active = false; };
  }, []);

  return (
    <div className="about-page">
      <section className="about-hero"><div className="container">
        <span className="section-tag"><Sparkles size={14} style={{ display: 'inline', marginRight: 4 }} />{content.heritageHeroEyebrow}</span>
        <h1 className="about-hero-title">{content.heritageHeroTitle}</h1>
        <p className="about-hero-subtitle">{content.heritageHeroSubtitle}</p>
      </div></section>

      <section className="story-section"><div className="container story-grid">
        <div className="story-image-wrap"><img src={content.storyImage} alt={content.storyImageAlt} className="story-main-img" />
          <div className="story-stamp"><span className="stamp-year">{content.storyStampTop}</span><span className="stamp-text">{content.storyStampBottom}</span></div>
        </div>
        <div className="story-content"><span className="section-tag">{content.storyEyebrow}</span>
          <h2 className="story-heading">{content.storyHeading}</h2>
          {(content.storyParagraphs || []).map((paragraph, index) => <p className="story-p" key={index}>{paragraph}</p>)}
          <div className="story-quote-card"><p className="quote-text">“{content.quote}”</p><span className="quote-author">— {content.quoteAuthor}</span></div>
        </div>
      </div></section>

      <section className="weaving-process-section"><div className="container">
        <div className="section-header"><span className="section-tag">{content.processEyebrow}</span>
          <h2 className="section-title">{content.processHeading}</h2><p className="section-subtitle">{content.processDescription}</p></div>
        <div className="process-steps-grid">{(content.processSteps || []).map((step, index) => {
          const StepIcon = processIcons[index % processIcons.length];
          return <div className="process-step-card" key={`${step.phase}-${step.title}`}>
            <div className="step-badge">{step.phase}</div><StepIcon size={28} className="step-icon" />
            <h3>{step.title}</h3><p>{step.description}</p>
          </div>;
        })}</div>
      </div></section>

      <section className="pillars-section"><div className="container">
        <div className="section-header"><span className="section-tag">{content.materialsEyebrow}</span>
          <h2 className="section-title">{content.materialsHeading}</h2><p className="section-subtitle">{content.materialsDescription}</p></div>
        <div className="pillars-grid">{(content.materials || []).map((material) => <div className="pillar-card" key={material.number}>
          <div className="pillar-num">{material.number}</div><h3 className="pillar-title">{material.title}</h3>
          <p className="pillar-text">{material.description}</p>
        </div>)}</div>
      </div></section>

      <section className="about-cta-section"><div className="container"><div className="about-cta-box">
        <h2 className="about-cta-heading">{content.heritageCtaHeading}</h2><p className="about-cta-text">{content.heritageCtaDescription}</p>
        <div className="about-cta-actions"><Link to="/products" className="btn btn-gold">View All Carpets <ArrowRight size={18} /></Link>
          <Link to="/contact" className="btn btn-outline-white">Contact For Inquiries</Link></div>
      </div></div></section>
    </div>
  );
};

export default About;
