import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, ShoppingBag, Sparkles } from 'lucide-react';
import { useCart } from '../context/CartContext';
import CatalogImage from './CatalogImage';
import './ProductCard.css';

const ProductCard = ({ product }) => {
  const { addToCart } = useCart();
  const navigate = useNavigate();
  const [cartMessage, setCartMessage] = useState('');

  const handleQuickAdd = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    setCartMessage('');
    try {
      const result = await addToCart(product, 1);
      setCartMessage(
        result?.savedLocally
          ? 'Saved on this device; server sync is unavailable.'
          : 'Added to your cart.'
      );
    } catch (error) {
      setCartMessage(error.message || 'Unable to add this carpet.');
    }
  };

  const handleOrderNow = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    setCartMessage('');
    try {
      const result = await addToCart(product, 1);
      navigate('/checkout', {
        state: { cartSavedLocally: Boolean(result?.savedLocally) },
      });
    } catch (error) {
      setCartMessage(error.message || 'Unable to add this carpet.');
    }
  };

  const discountPercent =
    product.originalPrice && product.originalPrice > product.price
      ? Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100)
      : null;

  return (
    <div className="carpet-card">
      <Link to={`/products/${product.id}`} className="carpet-card-link">
        {/* Card Media Wrapper */}
        <div className="carpet-image-box">
          <CatalogImage
            src={product.image}
            alt={product.name}
            className="carpet-img"
          />

          {/* Badges */}
          <div className="card-badges">
            {discountPercent && (
              <span className="badge badge-sale">-{discountPercent}%</span>
            )}
            {product.isNew && <span className="badge badge-new">New Acquisition</span>}
            {product.isFeatured && !product.isDemo && !discountPercent && !product.isNew && (
              <span className="badge badge-gold">
                <Sparkles size={11} style={{ marginRight: '3px' }} /> Masterpiece
              </span>
            )}
          </div>

        </div>
        {/* Card Info */}
        <div className="carpet-info">
          <div className="carpet-meta">
            <span className="carpet-category">{product.category}</span>
            {product.dimensions && (
              <span className="carpet-dimensions">{product.dimensions}</span>
            )}
          </div>

          <h3 className="carpet-title" title={product.name}>
            {product.name}
          </h3>

          {product.isDemo && (
            <p className="carpet-description">{product.description}</p>
          )}

          {product.origin && (
            <p className="carpet-origin">
              Origin: {product.origin}
            </p>
          )}

          <div className="carpet-pricing">
            <div className="price-group">
              <span className="current-price">
                {(product.price || 0).toLocaleString('en-IN', {
                  style: 'currency',
                  currency: 'INR',
                  minimumFractionDigits: 0,
                  maximumFractionDigits: 2,
                })}
              </span>
              {product.originalPrice && (
                <span className="original-price">
                  {product.originalPrice.toLocaleString('en-IN', {
                    style: 'currency',
                    currency: 'INR',
                    minimumFractionDigits: 0,
                    maximumFractionDigits: 2,
                  })}
                </span>
              )}
            </div>
            {product.knotDensity && (
              <span className="knot-badge">{product.knotDensity}</span>
            )}
          </div>
        </div>
      </Link>
      <div className="product-card-actions">
        <button
          type="button"
          className="product-card-action product-card-action-primary"
          onClick={handleQuickAdd}
          disabled={product.stock === 0}
        >
          <ShoppingBag size={16} aria-hidden="true" />
          {product.stock === 0 ? 'Unavailable' : 'Add to Cart'}
        </button>
        <button
          type="button"
          className="product-card-action product-card-action-secondary"
          onClick={handleOrderNow}
          disabled={product.stock === 0}
        >
          Order Now
          <ArrowRight size={16} aria-hidden="true" />
        </button>
      </div>
      {cartMessage && (
        <p className="product-card-message" role="status">
          {cartMessage}
        </p>
      )}
    </div>
  );
};

export default ProductCard;
