import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ShoppingBag,
  ShieldCheck,
  Truck,
  Sparkles,
  Check,
  Heart,
  Share2,
  Maximize2,
  RotateCcw
} from 'lucide-react';
import { productService } from '../services/productService';
import { useCart } from '../context/CartContext';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import Loading from '../components/Loading';
import ProductCard from '../components/ProductCard';
import CatalogImage from '../components/CatalogImage';
import './ProductDetails.css';

const ProductDetails = () => {
  const { id } = useParams();
  const { addToCart } = useCart();
  const navigate = useNavigate();

  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [retryKey, setRetryKey] = useState(0);
  const [cartError, setCartError] = useState('');
  const [activeImage, setActiveImage] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [addedToast, setAddedToast] = useState(false);
  const [activeTab, setActiveTab] = useState('specs');
  const [relatedProducts, setRelatedProducts] = useState([]);

  useDocumentTitle(product ? product.name : 'Masterpiece Details');

  useEffect(() => {
    const fetchDetails = async () => {
      setLoading(true);
      setLoadError('');
      window.scrollTo(0, 0);
      try {
        const item = await productService.getProductById(id);
        if (!item) {
          setProduct(null);
          setRelatedProducts([]);
          return;
        }

        setProduct(item);
        setActiveImage(item.image);
        try {
          const all = await productService.getAllProducts();
          const catRelated = all.filter((p) => p.id !== item.id && p.categorySlug === item.categorySlug);
          if (catRelated.length < 3) {
            const others = all.filter((p) => p.id !== item.id && p.categorySlug !== item.categorySlug);
            setRelatedProducts([...catRelated, ...others].slice(0, 3));
          } else {
            setRelatedProducts(catRelated.slice(0, 3));
          }
        } catch (relatedError) {
          console.warn('Could not load related carpets:', relatedError.message);
          setRelatedProducts([]);
        }
      } catch (err) {
        console.error('Error fetching product details:', err);
        setProduct(null);
        setLoadError('This carpet could not be loaded. Please try again.');
      } finally {
        setLoading(false);
      }
    };
    fetchDetails();
  }, [id, retryKey]);

  if (loading) {
    return <Loading fullPage message="Unfurling Carpet Artwork..." />;
  }

  if (loadError) {
    return (
      <div className="container" style={{ padding: '6rem 0', textAlign: 'center' }}>
        <h2 role="alert">{loadError}</h2>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => setRetryKey((key) => key + 1)}
        >
          Try Again
        </button>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="container" style={{ padding: '6rem 0', textAlign: 'center' }}>
        <h2>Carpet Not Found</h2>
        <p style={{ margin: '1rem 0 2rem' }}>The requested piece may have been acquired by a private collector.</p>
        <Link to="/products" className="btn btn-primary">Return to Catalog</Link>
      </div>
    );
  }

  const handleAddToCart = async () => {
    setCartError('');
    try {
      await addToCart(product, quantity);
      setAddedToast(true);
      setTimeout(() => setAddedToast(false), 3500);
    } catch (error) {
      setCartError(error.message || 'Unable to add this carpet to your cart.');
    }
  };

  const handleDemoBuyNow = async () => {
    setCartError('');
    try {
      await addToCart(product, quantity);
      navigate('/checkout?demo=true');
    } catch (error) {
      setCartError(error.message || 'Unable to start checkout.');
    }
  };

  const galleryImages = product.gallery && product.gallery.length > 0
    ? product.gallery
    : [product.image];

  return (
    <div className="product-details-page">
      {/* Breadcrumb row */}
      <div className="breadcrumb-strip">
        <div className="container breadcrumb-container">
          <Link to="/products" className="back-link">
            <ArrowLeft size={16} /> Return to Masterpiece Catalog
          </Link>
          <div className="breadcrumb-path">
            <Link to="/">Home</Link>
            <span>/</span>
            <Link to="/products">Carpets</Link>
            <span>/</span>
            <span className="current-crumb">{product.name}</span>
          </div>
        </div>
      </div>

      <div className="container details-main-grid">
        {/* Left Column: Visual Gallery */}
        <div className="gallery-col">
          <div className="main-image-display">
            <CatalogImage
              src={activeImage}
              alt={product.name}
              className="featured-display-img"
            />
            {product.isFeatured && !product.isDemo && (
              <span className="featured-artwork-badge">
                <Sparkles size={13} /> Museum Grade
              </span>
            )}
          </div>

          {/* Thumbnails row */}
          {galleryImages.length > 1 && (
            <div className="thumbnails-row">
              {galleryImages.map((imgUrl, index) => (
                <button
                  key={index}
                  className={`thumb-btn ${activeImage === imgUrl ? 'active' : ''}`}
                  onClick={() => setActiveImage(imgUrl)}
                >
                  <CatalogImage src={imgUrl} alt={`${product.name} perspective ${index + 1}`} />
                </button>
              ))}
            </div>
          )}

          {/* Guarantee Highlights */}
          {!product.isDemo && (
            <div className="gallery-assurances">
              <div className="assurance-box">
                <ShieldCheck size={20} className="assurance-icon" />
                <div>
                  <strong>Archival Provenance</strong>
                  <p>Includes wax-sealed certificate signed by our head curator.</p>
                </div>
              </div>
              <div className="assurance-box">
                <Truck size={20} className="assurance-icon" />
                <div>
                  <strong>White-Glove In-Home Placement</strong>
                  <p>Insured global transport directly into your chosen salon.</p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Spec & Acquisition Options */}
        <div className="details-col">
          <div className="details-header">
            <span className="details-category">{product.category}</span>
            <h1 className="details-title">{product.name}</h1>
            <p className="details-origin">
              {product.isDemo ? 'Origin:' : 'Loom of Origin:'}{' '}
              <strong>{product.origin || 'Not specified'}</strong>
            </p>
          </div>

          {/* Price */}
          <div className="details-price-row">
            <div className="price-display">
              <span className="current-price-lg">
                {product.price.toLocaleString('en-IN', {
                  style: 'currency',
                  currency: 'INR',
                  minimumFractionDigits: 0,
                  maximumFractionDigits: 2,
                })}
              </span>
              {product.originalPrice && (
                <span className="original-price-lg">
                  {product.originalPrice.toLocaleString('en-IN', {
                    style: 'currency',
                    currency: 'INR',
                    minimumFractionDigits: 0,
                    maximumFractionDigits: 2,
                  })}
                </span>
              )}
            </div>
            {!product.isDemo && (
              <span className="tax-inclusive-note">Duty & Insured Freight Included</span>
            )}
          </div>

          <p className="details-summary">{product.description}</p>

          {/* Core Spec Pill Grid */}
          <div className="specs-summary-grid">
            <div className="spec-pill">
              <span className="spec-label">Dimensions</span>
              <span className="spec-value">{product.dimensions || 'Not specified'}</span>
            </div>
            <div className="spec-pill">
              <span className="spec-label">Knot Count</span>
              <span className="spec-value">{product.knotDensity || 'Not specified'}</span>
            </div>
            <div className="spec-pill">
              <span className="spec-label">Material Composition</span>
              <span className="spec-value">{product.material || 'Not specified'}</span>
            </div>
            <div className="spec-pill">
              <span className="spec-label">Availability</span>
              <span className="spec-value status-available">
                <Check size={14} style={{ display: 'inline', marginRight: '3px' }} />
                {product.isDemo ? 'Availability on request' : product.leadTime || 'In Stock'}
              </span>
            </div>
          </div>

          {/* Purchase Actions */}
          <div className="acquisition-actions">
            <div className="quantity-counter">
              <button
                className="qty-btn"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              >
                -
              </button>
              <span className="qty-display">{quantity}</span>
              <button
                className="qty-btn"
                onClick={() => setQuantity((q) => q + 1)}
              >
                +
              </button>
            </div>

            <button
              className="btn btn-primary btn-add-cart"
              onClick={handleAddToCart}
              disabled={product.stock === 0}
            >
              <ShoppingBag size={20} />
              {product.isDemo
                ? 'Add to Cart'
                : product.stock === 0
                  ? 'Currently Unavailable'
                  : 'Add to Acquisition Portfolio'}
            </button>
            {product.isDemo && (
              <button
                type="button"
                className="btn btn-outline btn-add-cart"
                onClick={handleDemoBuyNow}
              >
                Proceed to Checkout
              </button>
            )}
          </div>
          {cartError && <p role="status">{cartError}</p>}

          {/* Success Toast */}
          {addedToast && (
            <div className="added-toast-banner">
              <Check size={18} />
              <span>
                {product.isDemo
                  ? `Added "${product.name}" to your cart.`
                  : `Added "${product.name}" to your cart.`}
              </span>
              <Link to="/cart" className="view-cart-link">
                View Cart &rarr;
              </Link>
            </div>
          )}

          {/* Informational Tabs */}
          <div className="details-tabs">
            <div className="tabs-nav">
              <button
                className={`tab-btn ${activeTab === 'specs' ? 'active' : ''}`}
                onClick={() => setActiveTab('specs')}
              >
                Weaving Specifications
              </button>
              <button
                className={`tab-btn ${activeTab === 'provenance' ? 'active' : ''}`}
                onClick={() => setActiveTab('provenance')}
              >
                Artisan Provenance
              </button>
              <button
                className={`tab-btn ${activeTab === 'care' ? 'active' : ''}`}
                onClick={() => setActiveTab('care')}
              >
                Restoration & Care
              </button>
            </div>

            <div className="tab-body">
              {activeTab === 'specs' && (
                <div className="tab-pane">
                  <table className="specs-table">
                    <tbody>
                      <tr>
                        <td>Foundation Warp & Weft</td>
                        <td>Not specified</td>
                      </tr>
                      <tr>
                        <td>Pile Fiber</td>
                        <td>{product.material}</td>
                      </tr>
                      <tr>
                        <td>Knot Style</td>
                        <td>Not specified</td>
                      </tr>
                      <tr>
                        <td>Color Pigments</td>
                        <td>Not specified</td>
                      </tr>
                      <tr>
                        <td>Pile Height</td>
                        <td>Not specified</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              )}

              {activeTab === 'provenance' && (
                <div className="tab-pane">
                  {product.isDemo ? (
                    <p>Verified provenance and certificate details are not listed for this carpet.</p>
                  ) : (
                    <>
                      <p>
                        Every carpet in our catalog is authenticated with documented loom origin, fiber purity, and knot density specifications.
                      </p>
                      <p style={{ marginTop: '0.75rem' }}>
                        Accompanied by a certificate dossier detailing the regional weaving style, knot structure, and care guidelines.
                      </p>
                    </>
                  )}
                </div>
              )}

              {activeTab === 'care' && (
                <div className="tab-pane">
                  <p>Contact us for carpet care guidance.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Related Products */}
      {relatedProducts.length > 0 && (
        <section className="related-section">
          <div className="container">
            <div className="section-header">
              <span className="section-tag">Complementary Masterpieces</span>
              <h2 className="section-title">You May Also Admire</h2>
            </div>
            <div className="products-grid">
              {relatedProducts.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
};

export default ProductDetails;
