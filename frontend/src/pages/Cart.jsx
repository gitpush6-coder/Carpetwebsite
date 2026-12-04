import React from 'react';
import { Link } from 'react-router-dom';
import { Trash2, Plus, Minus, ArrowLeft, ShoppingBag, ShieldCheck, Truck, Sparkles, ArrowRight } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import Loading from '../components/Loading';
import './Cart.css';

const Cart = () => {
  useDocumentTitle('Acquisition Portfolio');
  const {
    cartItems,
    removeFromCart,
    updateQuantity,
    clearCart,
    cartCount,
    loading,
    cartError,
  } = useCart();
  const [actionError, setActionError] = React.useState('');
  const subtotal = cartItems.reduce(
    (total, item) =>
      total +
      Math.max(Number(item.price) || 0, Number(item.originalPrice) || 0) *
        (Number(item.quantity) || 0),
    0
  );
  const discount = cartItems.reduce((total, item) => {
    const originalPrice = Number(item.originalPrice) || 0;
    const price = Number(item.price) || 0;
    return total + Math.max(0, originalPrice - price) * (Number(item.quantity) || 0);
  }, 0);
  const delivery = 0;
  const total = Math.max(0, subtotal - discount + delivery);
  const formatPrice = (amount) =>
    Number(amount || 0).toLocaleString('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    });

  const runCartAction = async (action) => {
    setActionError('');
    try {
      await action();
    } catch (error) {
      setActionError(error.message || 'Unable to update your cart.');
    }
  };

  const renderCartItem = (item) => (
    <div key={item.id} className={`cart-item-row ${item.isDemo ? 'demo-cart-item' : ''}`}>
      <Link to={`/products/${item.id}`} className="item-thumbnail-wrap">
        <img src={item.image} alt={item.name} className="item-thumbnail" />
      </Link>

      <div className="item-details">
        <span className="item-category">{item.category}</span>
        <Link to={`/products/${item.id}`} className="item-name">
          {item.name}
        </Link>
        {item.dimensions && (
          <span className="item-dimensions">Dimensions: {item.dimensions}</span>
        )}
        <span className="item-unit-price">
          {formatPrice(item.price)} each
        </span>
      </div>

      <div className="item-actions">
        <div className="item-qty-control">
          <button
            onClick={() =>
              runCartAction(() => updateQuantity(item.id, item.quantity - 1))
            }
            className="item-qty-btn"
            aria-label={`Decrease quantity of ${item.name}`}
          >
            <Minus size={14} />
          </button>
          <span className="item-qty-val">{item.quantity}</span>
          <button
            onClick={() =>
              runCartAction(() => updateQuantity(item.id, item.quantity + 1))
            }
            className="item-qty-btn"
            aria-label={`Increase quantity of ${item.name}`}
          >
            <Plus size={14} />
          </button>
        </div>

        <span className="item-total-price">
          {formatPrice(item.price * item.quantity)}
        </span>

        <button
          onClick={() => runCartAction(() => removeFromCart(item.id))}
          className="item-remove-btn"
          title="Remove piece"
          aria-label={`Remove ${item.name} from cart`}
        >
          <Trash2 size={18} />
        </button>
      </div>
    </div>
  );

  if (loading) {
    return <Loading fullPage message="Loading your acquisition portfolio..." />;
  }

  if (cartItems.length === 0) {
    return (
      <div className="cart-page">
        <div className="container empty-cart-container">
          <div className="empty-cart-card">
            {(cartError || actionError) && (
              <p role="alert">{actionError || cartError}</p>
            )}
            <div className="empty-cart-icon">
              <ShoppingBag size={48} />
            </div>
            <h1 className="empty-cart-title">Your Acquisition Portfolio is Empty</h1>
            <p className="empty-cart-desc">
              You have not selected any handcrafted masterpieces yet. Explore our vault to find authentic Persian, Kashmiri silk, or contemporary heirloom carpets.
            </p>
            <Link to="/products" className="btn btn-primary">
              Explore Masterpiece Vault
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="cart-page">
      <div className="cart-header-banner">
        <div className="container">
          <span className="section-tag">
            <Sparkles size={14} style={{ display: 'inline', marginRight: '4px' }} />
            Reserved Masterpieces
          </span>
          <h1 className="cart-title">Your Acquisition Portfolio ({cartCount} {cartCount === 1 ? 'Piece' : 'Pieces'})</h1>
        </div>
      </div>

      <div className="container cart-body-grid">
        {/* Items List */}
        <div className="cart-items-col">
          <div className="cart-items-card">
            <div className="items-header-bar">
              <span>Selected Carpet Artwork</span>
              <button
                onClick={() => runCartAction(clearCart)}
                className="clear-portfolio-btn"
              >
                Clear Cart
              </button>
            </div>

            {(cartError || actionError) && (
              <p role="alert">{actionError || cartError}</p>
            )}

            <div className="cart-items-list">
              {cartItems.map(renderCartItem)}
            </div>

            <div className="cart-continue-strip">
              <Link to="/products" className="continue-shopping-link">
                <ArrowLeft size={16} /> Continue Shopping
              </Link>
            </div>
          </div>
        </div>

        {/* Order Summary & Concierge Review */}
        <div className="cart-summary-col">
          <div className="summary-card">
            <h2 className="summary-title">Acquisition Summary</h2>

            <div className="cart-summary-section">
                <div className="summary-rows">
                  <div className="summary-row">
                    <span>Subtotal ({cartCount} {cartCount === 1 ? 'item' : 'items'})</span>
                    <span>{formatPrice(subtotal)}</span>
                  </div>
                  <div className="summary-row">
                    <span>Delivery</span>
                    <span>{delivery === 0 ? '₹0' : formatPrice(delivery)}</span>
                  </div>
                  {discount > 0 && (
                    <div className="summary-row cart-discount-row">
                      <span>Discount</span>
                      <span>−{formatPrice(discount)}</span>
                    </div>
                  )}
                  <div className="summary-divider"></div>
                  <div className="summary-row total-row">
                    <span>Grand Total</span>
                    <span className="total-amount">{formatPrice(total)}</span>
                  </div>
                </div>

                <Link to="/checkout" className="btn btn-primary btn-checkout-inquire cart-checkout-cta">
                  PROCEED TO CHECKOUT <ArrowRight size={18} />
                </Link>

                <div className="summary-perks">
                  <div className="summary-perk">
                    <ShieldCheck size={18} className="perk-icon" />
                    <span>30-Day In-Home Evaluation Period</span>
                  </div>
                  <div className="summary-perk">
                    <Truck size={18} className="perk-icon" />
                    <span>Custom Crating & Insured Air Transit</span>
                  </div>
                </div>
            </div>

          </div>
        </div>
      </div>
    </div>
  );
};

export default Cart;
