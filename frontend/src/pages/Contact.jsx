import React, { useEffect, useState } from 'react';
import { ArrowDown, ArrowRight, ArrowUpRight, CheckCircle2, Mail, MapPin, Phone, Send, Sparkles } from 'lucide-react';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import api from '../services/api';
import { CONTACT_CONTENT_DEFAULTS } from '../data/storefrontDefaults.js';
import './Contact.css';

const HERO_IMAGE = 'https://images.unsplash.com/photo-1600121848594-d8644e57abab?auto=format&fit=crop&w=2200&q=88';
const FALLBACK_IMAGE = 'https://images.unsplash.com/photo-1579656381226-5fc0f0100c3b?auto=format&fit=crop&w=1400&q=82';

const SERVICES = [
  {
    number: '01',
    title: 'Custom Carpet Design',
    description: 'A considered conversation about dimensions, palette, pattern and the character of your space.',
    image: 'https://images.unsplash.com/photo-1594040226829-7f251ab46d80?auto=format&fit=crop&w=1000&q=82',
    alt: 'Handwoven carpet in a warmly layered interior',
  },
  {
    number: '02',
    title: 'Private In-Home Viewing',
    description: 'Explore selected pieces in the light, proportions and setting of your own home.',
    image: 'https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=1000&q=82',
    alt: 'Quiet, refined living room with layered natural textures',
  },
  {
    number: '03',
    title: 'Care & Preservation',
    description: 'Thoughtful guidance for caring for fine fibres and preserving a carpet across generations.',
    image: 'https://images.unsplash.com/photo-1534349762230-e0cadf78f5da?auto=format&fit=crop&w=1000&q=82',
    alt: 'Traditional carpet detail in a softly lit room',
  },
  {
    number: '04',
    title: 'Interior Design Consultation',
    description: 'Bring material, colour and craftsmanship together with a piece chosen for your interiors.',
    image: 'https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=1000&q=82',
    alt: 'Elegant interior with warm tones and considered furnishings',
  },
];

const PROCESS_STEPS = [
  { number: '01', title: 'Share Your Vision', description: 'Tell us about your room, your references and what matters most to you.' },
  { number: '02', title: 'Discover Your Collection', description: 'We gather styles, origins and colours that speak to your brief.' },
  { number: '03', title: 'Personalized Consultation', description: 'Explore details and practical considerations with our team.' },
  { number: '04', title: 'Find Your Perfect Carpet', description: 'Choose a piece that feels at home in your space and your story.' },
];

const ImageWithFallback = ({ src, alt, className, loading = 'lazy' }) => (
  <img
    className={className}
    src={src}
    alt={alt}
    loading={loading}
    onError={(event) => {
      const image = event.currentTarget;
      if (image.dataset.fallbackApplied) {
        image.classList.add('is-unavailable');
        return;
      }
      image.dataset.fallbackApplied = 'true';
      image.src = FALLBACK_IMAGE;
    }}
  />
);

const Contact = () => {
  useDocumentTitle('Bespoke Carpet Consultation');
  const [content, setContent] = useState(CONTACT_CONTENT_DEFAULTS);

  useEffect(() => {
    if (import.meta.env.VITE_CATALOG_SOURCE !== 'api') return undefined;
    let active = true;
    api.get('/storefront/contact').then(({ data }) => {
      if (active) setContent({ ...CONTACT_CONTENT_DEFAULTS, ...(data?.data || {}) });
    }).catch((error) => console.error('Unable to load contact content:', error.message));
    return () => { active = false; };
  }, []);

  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    phone: '',
    serviceType: CONTACT_CONTENT_DEFAULTS.serviceOptions[0] || '',
    carpetStyle: CONTACT_CONTENT_DEFAULTS.styleOptions[0] || '',
    roomDimensions: '',
    message: '',
  });

  useEffect(() => {
    const services = Array.isArray(content.serviceOptions) ? content.serviceOptions : [];
    const styles = Array.isArray(content.styleOptions) ? content.styleOptions : [];
    setFormData((current) => ({
      ...current,
      serviceType: services.includes(current.serviceType) ? current.serviceType : (services[0] || ''),
      carpetStyle: styles.includes(current.carpetStyle) ? current.carpetStyle : (styles[0] || ''),
    }));
  }, [content]);

  const [validationErrors, setValidationErrors] = useState({});
  const [submittedData, setSubmittedData] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const validate = () => {
    const errors = {};
    if (formData.fullName.trim().length < 2 || formData.fullName.trim().length > 80) errors.fullName = 'Please enter your full name (2 to 80 characters).';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim()) || formData.email.trim().length > 254) errors.email = 'Please provide a valid email address (up to 254 characters).';
    if (formData.phone.trim().length > 40) errors.phone = 'Phone number cannot exceed 40 characters.';
    if (formData.serviceType.length > 100) errors.serviceType = 'Please choose a consultation under 100 characters.';
    if (formData.carpetStyle.length > 100) errors.carpetStyle = 'Please choose a collection under 100 characters.';
    if (formData.roomDimensions.trim().length > 120) errors.roomDimensions = 'Dimensions cannot exceed 120 characters.';
    if (formData.message.trim().length < 10 || formData.message.trim().length > 2000) errors.message = 'Please enter a message between 10 and 2000 characters.';
    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormData((current) => ({ ...current, [name]: value }));
    if (validationErrors[name]) setValidationErrors((current) => ({ ...current, [name]: undefined }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!validate()) return;
    setSubmitting(true);
    setSubmitError('');
    try {
      await api.post('/inquiries', formData);
      setSubmittedData({ ...formData, submittedAt: new Date().toLocaleTimeString() });
    } catch (error) {
      setSubmitError(error.response?.data?.message || 'We could not submit your request. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = () => {
    setSubmittedData(null);
    setFormData({
      fullName: '', email: '', phone: '',
      serviceType: content.serviceOptions?.[0] || '',
      carpetStyle: content.styleOptions?.[0] || '',
      roomDimensions: '', message: '',
    });
    setValidationErrors({});
    setSubmitError('');
  };

  const contactDetails = [
    content.businessEmail && { icon: Mail, label: 'Email', value: content.businessEmail, href: `mailto:${content.businessEmail}` },
    content.businessPhone && { icon: Phone, label: 'Phone', value: content.businessPhone, href: `tel:${content.businessPhone}` },
    content.businessAddress && { icon: MapPin, label: 'Showroom', value: content.businessAddress },
  ].filter(Boolean);

  const services = Array.isArray(content.serviceOptions) ? content.serviceOptions : [];
  const styles = Array.isArray(content.styleOptions) ? content.styleOptions : [];

  return (
    <div className="contact-page">
      <section className="contact-hero" aria-labelledby="contact-hero-title">
        <ImageWithFallback src={HERO_IMAGE} alt="Persian carpet anchoring a warm, considered interior" className="contact-hero-image" loading="eager" />
        <div className="contact-hero-shade" />
        <div className="contact-hero-content">
          <span className="contact-kicker"><Sparkles size={14} aria-hidden="true" /> Bespoke carpet consultation</span>
          <h1 id="contact-hero-title">Craft Your Vision.<br /><em>Weaving Your Story.</em></h1>
          <p>{content.contactHeroSubtitle || 'From the first sketch to the final knot, begin a personal conversation about a carpet made for the way you live.'}</p>
          <a className="contact-hero-cta" href="#bespoke-inquiry">Begin Your Consultation <ArrowRight size={17} aria-hidden="true" /></a>
        </div>
        <a className="contact-hero-scroll" href="#bespoke-inquiry" aria-label="Scroll to consultation"><span>Scroll to discover</span><ArrowDown size={15} aria-hidden="true" /></a>
        <span className="contact-hero-index" aria-hidden="true">SULTAN CARPET GALLERY <i /> ATELIER 01</span>
      </section>

      <section className="contact-consultation section-shell" id="bespoke-inquiry" aria-labelledby="consultation-heading">
        <div className="contact-story-column">
          <div className="contact-story-image-wrap">
            <ImageWithFallback src={FALLBACK_IMAGE} alt="Traditional carpet craftsmanship and layered textile detail" className="contact-story-image" />
            <div className="contact-image-caption"><span>Made with intention</span><span>01 / 04</span></div>
          </div>
          <div className="contact-story-copy">
            <span className="contact-eyebrow">A conversation in craft</span>
            <h2 id="consultation-heading">A Personal Approach to Timeless Craft</h2>
            <p>Choosing a carpet is an intimate decision. We listen to how you live, what draws your eye and the feeling you want a room to hold, then guide you through pieces and possibilities with care.</p>
            <span className="contact-signature" aria-hidden="true">Sultan <i /> Gallery</span>
          </div>
          <div className="contact-details-panel">
            <span className="contact-eyebrow">Connect with our atelier</span>
            {contactDetails.length ? (
              <ul>
                {contactDetails.map(({ icon: Icon, label, value, href }) => (
                  <li key={label}><Icon size={17} aria-hidden="true" /><span><small>{label}</small>{href ? <a href={href}>{value}</a> : <span>{value}</span>}</span></li>
                ))}
              </ul>
            ) : <p>Share your enquiry through the consultation form and our team will follow up using the details you provide.</p>}
          </div>
        </div>

        <div className="contact-form-card">
          {submittedData ? (
            <div className="contact-success" role="status">
              <CheckCircle2 size={42} aria-hidden="true" />
              <span className="contact-eyebrow">Your enquiry is with us</span>
              <h2>Thank you, {submittedData.fullName}.</h2>
              <p>Your consultation request has been received. Our team will follow up using the contact details you provided.</p>
              <div className="contact-success-summary">
                <span><small>Consultation</small>{submittedData.serviceType || 'Bespoke enquiry'}</span>
                <span><small>Collection</small>{submittedData.carpetStyle || 'To be discussed'}</span>
              </div>
              <button type="button" className="contact-submit-button" onClick={handleReset}>Start another enquiry <ArrowRight size={17} aria-hidden="true" /></button>
            </div>
          ) : (
            <>
              <div className="contact-form-heading">
                <span className="contact-eyebrow">Tell us what you are imagining</span>
                <h2>{content.contactFormTitle || 'Begin a Conversation'}</h2>
                <p>{content.contactFormDescription || 'Share a few details and we will help you explore the right piece for your home.'}</p>
              </div>
              {submitError && <div className="contact-form-alert" role="alert">{submitError}</div>}
              {Object.keys(validationErrors).some((key) => validationErrors[key]) && <div className="contact-form-alert" role="alert">Please review the highlighted fields before sending.</div>}
              <form onSubmit={handleSubmit} className="contact-form" noValidate>
                <div className="contact-field-row">
                  <div className="contact-field">
                    <label htmlFor="fullName">Full Name <span>*</span></label>
                    <input id="fullName" name="fullName" type="text" autoComplete="name" placeholder="Your name" value={formData.fullName} onChange={handleChange} aria-invalid={Boolean(validationErrors.fullName)} aria-describedby={validationErrors.fullName ? 'fullName-error' : undefined} />
                    {validationErrors.fullName && <small className="contact-field-error" id="fullName-error">{validationErrors.fullName}</small>}
                  </div>
                  <div className="contact-field">
                    <label htmlFor="email">Email Address <span>*</span></label>
                    <input id="email" name="email" type="email" autoComplete="email" placeholder="you@example.com" value={formData.email} onChange={handleChange} aria-invalid={Boolean(validationErrors.email)} aria-describedby={validationErrors.email ? 'email-error' : undefined} />
                    {validationErrors.email && <small className="contact-field-error" id="email-error">{validationErrors.email}</small>}
                  </div>
                </div>
                <div className="contact-field-row">
                  <div className="contact-field">
                    <label htmlFor="phone">Phone Number <small>(Optional)</small></label>
                    <input id="phone" name="phone" type="tel" autoComplete="tel" placeholder="Your preferred number" value={formData.phone} onChange={handleChange} aria-invalid={Boolean(validationErrors.phone)} aria-describedby={validationErrors.phone ? 'phone-error' : undefined} />
                    {validationErrors.phone && <small className="contact-field-error" id="phone-error">{validationErrors.phone}</small>}
                  </div>
                  <div className="contact-field">
                    <label htmlFor="serviceType">Nature of Consultation</label>
                    <select id="serviceType" name="serviceType" value={formData.serviceType} onChange={handleChange} aria-invalid={Boolean(validationErrors.serviceType)} aria-describedby={validationErrors.serviceType ? 'serviceType-error' : undefined}>
                      {services.map((option) => <option key={option} value={option}>{option}</option>)}
                    </select>
                    {validationErrors.serviceType && <small className="contact-field-error" id="serviceType-error">{validationErrors.serviceType}</small>}
                  </div>
                </div>
                <div className="contact-field-row">
                  <div className="contact-field">
                    <label htmlFor="carpetStyle">Collection Interest</label>
                    <select id="carpetStyle" name="carpetStyle" value={formData.carpetStyle} onChange={handleChange} aria-invalid={Boolean(validationErrors.carpetStyle)} aria-describedby={validationErrors.carpetStyle ? 'carpetStyle-error' : undefined}>
                      {styles.map((option) => <option key={option} value={option}>{option}</option>)}
                    </select>
                    {validationErrors.carpetStyle && <small className="contact-field-error" id="carpetStyle-error">{validationErrors.carpetStyle}</small>}
                  </div>
                  <div className="contact-field">
                    <label htmlFor="roomDimensions">Estimated Space Dimensions</label>
                    <input id="roomDimensions" name="roomDimensions" type="text" placeholder="e.g. 10 ft × 14 ft living room" value={formData.roomDimensions} onChange={handleChange} aria-invalid={Boolean(validationErrors.roomDimensions)} aria-describedby={validationErrors.roomDimensions ? 'roomDimensions-error' : undefined} />
                    {validationErrors.roomDimensions && <small className="contact-field-error" id="roomDimensions-error">{validationErrors.roomDimensions}</small>}
                  </div>
                </div>
                <div className="contact-field">
                  <label htmlFor="message">Message or Special Considerations <span>*</span></label>
                  <textarea id="message" name="message" rows={5} placeholder="Tell us about your space, palette, preferred motifs or any questions…" value={formData.message} onChange={handleChange} aria-invalid={Boolean(validationErrors.message)} aria-describedby={validationErrors.message ? 'message-error' : undefined} />
                  {validationErrors.message && <small className="contact-field-error" id="message-error">{validationErrors.message}</small>}
                </div>
                <button type="submit" className="contact-submit-button" disabled={submitting}>
                  {submitting ? 'Sending your request…' : 'Send Consultation Request'} <Send size={16} aria-hidden="true" />
                </button>
                <p className="contact-form-note">Your details are used only to respond to this enquiry.</p>
              </form>
            </>
          )}
        </div>
      </section>

      <section className="contact-services" aria-labelledby="services-heading">
        <div className="section-shell">
          <div className="contact-section-heading">
            <div><span className="contact-eyebrow">Considered, personal guidance</span><h2 id="services-heading">Our Bespoke Services</h2></div>
            <p>From the first idea to the life of a carpet at home, each conversation begins with what matters to you.</p>
          </div>
          <div className="contact-service-grid">
            {SERVICES.map((service) => (
              <article className="contact-service-card" key={service.number}>
                <div className="contact-service-image-wrap">
                  <ImageWithFallback src={service.image} alt={service.alt} className="contact-service-image" />
                  <span className="contact-service-number">{service.number}</span>
                </div>
                <div className="contact-service-copy"><h3>{service.title}</h3><p>{service.description}</p><a href="#bespoke-inquiry" aria-label={`Enquire about ${service.title}`}>Explore this service <ArrowUpRight size={15} aria-hidden="true" /></a></div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="contact-process section-shell" aria-labelledby="process-heading">
        <div className="contact-process-intro"><span className="contact-eyebrow">A thoughtful beginning</span><h2 id="process-heading">How It Works</h2><p>A clear, personal path from first conversation to the carpet that feels like yours.</p></div>
        <ol className="contact-process-list">
          {PROCESS_STEPS.map((step) => <li key={step.number}><span className="contact-process-number">{step.number}</span><span className="contact-process-marker" aria-hidden="true" /><h3>{step.title}</h3><p>{step.description}</p></li>)}
        </ol>
      </section>

      <section className="contact-showroom" aria-labelledby="showroom-heading">
        <ImageWithFallback src="https://images.unsplash.com/photo-1507652313519-d4e9174996dd?auto=format&fit=crop&w=2200&q=85" alt="Warm, inviting interior layered with artisan furnishings" className="contact-showroom-image" />
        <div className="contact-showroom-overlay" />
        <div className="contact-showroom-content"><span className="contact-eyebrow">A home for lasting craft</span><h2 id="showroom-heading">Where Heritage<br /><em>Meets Your Home</em></h2><p>Discover the texture, rhythm and quiet presence of handwoven carpets. Our team is here to help you find the one that belongs in your story.</p><a href="#bespoke-inquiry" className="contact-showroom-cta">Begin Your Consultation <ArrowRight size={17} aria-hidden="true" /></a></div>
        <span className="contact-showroom-caption">Textile heritage · considered living</span>
      </section>
    </div>
  );
};

export default Contact;
