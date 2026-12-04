import React, { useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  CreditCard,
  LockKeyhole,
  ShieldCheck,
  Smartphone,
  Wallet,
  Landmark,
  AlertCircle,
  LoaderCircle,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import './Checkout.css';

const PAYMENT_METHODS = [
  { id: 'upi', label: 'UPI', Icon: Smartphone },
  { id: 'card', label: 'Credit / Debit Card', Icon: CreditCard },
  { id: 'netbanking', label: 'Net Banking', Icon: Landmark },
  { id: 'wallet', label: 'Wallets', Icon: Wallet },
];

const formatINR = (amount) =>
  Number(amount || 0).toLocaleString('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });

const Checkout = () => {
  useDocumentTitle('Secure Checkout');
  const location = useLocation();
  const cartSavedLocally = Boolean(location.state?.cartSavedLocally);
  const { user } = useAuth();
  const { cartItems } = useCart();
  const [paymentMethod, setPaymentMethod] = useState('');
  const [paymentState, setPaymentState] = useState('form');
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [customer, setCustomer] = useState({
    fullName: user?.name || '',
    email: user?.email || '',
    mobile: user?.phone || '',
    house: user?.address?.house || '',
    street: user?.address?.street || '',
    city: user?.address?.city || '',
    state: user?.address?.state || '',
    pinCode: user?.address?.postalCode || '',
  });
  const [paymentDetails, setPaymentDetails] = useState({
    upiId: '',
    cardholder: '',
    cardNumber: '',
    expiry: '',
    cvv: '',
    bank: '',
    wallet: '',
  });
  const [formError, setFormError] = useState('');

  const totals = useMemo(() => {
    const subtotal = cartItems.reduce(
      (sum, item) =>
        sum +
        Math.max(Number(item.price) || 0, Number(item.originalPrice) || 0) *
          (Number(item.quantity) || 0),
      0
    );
    const discount = cartItems.reduce((sum, item) => {
      const saved = Math.max(0, (Number(item.originalPrice) || 0) - (Number(item.price) || 0));
      return sum + saved * (Number(item.quantity) || 0);
    }, 0);
    const delivery = 0;
    return {
      subtotal,
      discount,
      delivery,
      total: Math.max(0, subtotal - discount + delivery),
    };
  }, [cartItems]);

  const updateCustomer = (event) => {
    setCustomer((current) => ({ ...current, [event.target.name]: event.target.value }));
    setFormError('');
  };

  const updatePaymentDetails = (event) => {
    setPaymentDetails((current) => ({
      ...current,
      [event.target.name]: event.target.value,
    }));
    setFormError('');
  };

  const validateCustomer = () => {
    const requiredCustomerFields = [
      ['fullName', 'Full name'],
      ['email', 'Email address'],
      ['mobile', 'Mobile number'],
      ['house', 'House / flat number'],
      ['street', 'Street / area'],
      ['city', 'City'],
      ['state', 'State'],
      ['pinCode', 'PIN code'],
    ];
    const missing = requiredCustomerFields.find(
      ([key]) => !String(customer[key] || '').trim()
    );
    if (missing) {
      document.getElementById(`checkout-${missing[0]}`)?.focus();
      return `${missing[1]} is required.`;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email)) {
      return 'Enter a valid email address.';
    }
    const mobileDigits = customer.mobile.replace(/\D/g, '');
    if (!/^([6-9]\d{9}|91[6-9]\d{9})$/.test(mobileDigits)) {
      return 'Enter a valid 10-digit Indian mobile number.';
    }
    if (!/^\d{6}$/.test(customer.pinCode.trim())) {
      return 'Enter a valid 6-digit PIN code.';
    }
    return '';
  };

  const openPaymentMethods = () => {
    const customerError = validateCustomer();
    if (customerError) {
      setFormError(customerError);
      return;
    }
    setFormError('');
    setPaymentModalOpen(true);
  };

  const validatePayment = () => {
    if (!paymentMethod) return 'Choose a payment method to continue.';
    if (paymentMethod === 'upi' && !/^[\w.-]+@[\w.-]+$/.test(paymentDetails.upiId.trim())) {
      return 'Enter a valid UPI ID.';
    }
    if (paymentMethod === 'card') {
      const digits = paymentDetails.cardNumber.replace(/\D/g, '');
      if (!paymentDetails.cardholder.trim()) return 'Enter the cardholder name.';
      if (digits.length < 12 || digits.length > 19) return 'Enter a valid card number.';
      if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(paymentDetails.expiry)) {
        return 'Enter the expiry in MM/YY format.';
      }
      if (!/^\d{3,4}$/.test(paymentDetails.cvv)) return 'Enter a 3 or 4 digit security code.';
    }
    if (paymentMethod === 'netbanking' && !paymentDetails.bank) {
      return 'Choose a bank to continue.';
    }
    if (paymentMethod === 'wallet' && !paymentDetails.wallet) {
      return 'Choose a wallet to continue.';
    }
    return '';
  };

  const processPayment = async (event, outcome = 'success') => {
    event.preventDefault();
    if (paymentState === 'processing') return;

    const customerError = validateCustomer();
    if (customerError) {
      setFormError(customerError);
      return;
    }
    const paymentError = validatePayment();
    if (paymentError) {
      setFormError(paymentError);
      return;
    }
    if (!cartItems.length) {
      setFormError('Your cart is empty. Add a carpet before checkout.');
      return;
    }

    setFormError('');
    setPaymentState('processing');
    window.setTimeout(() => {
      setPaymentDetails({
        upiId: '',
        cardholder: '',
        cardNumber: '',
        expiry: '',
        cvv: '',
        bank: '',
        wallet: '',
      });
      setPaymentState(outcome);
    }, 1400);
  };

  if (!cartItems.length && paymentState === 'form') {
    return (
      <div className="checkout-page">
        <div className="checkout-empty">
          <div className="checkout-result-icon"><CreditCard size={30} /></div>
          <span className="section-tag">Your selection</span>
          <h1>Your cart is waiting</h1>
          <p>Add a carpet to your cart before continuing to checkout.</p>
          <Link to="/products" className="btn btn-primary">Continue Shopping <ArrowRight size={17} /></Link>
        </div>
      </div>
    );
  }

  if (paymentState === 'processing') {
    return (
      <div className="checkout-page checkout-state-page" aria-live="polite">
        <div className="checkout-result-card">
          <div className="checkout-processing-icon"><LoaderCircle size={34} /></div>
          <span className="section-tag">Payment status</span>
          <h1>Preparing your payment</h1>
          <p>Please wait…</p>
          <div className="checkout-progress"><span /></div>
          <CheckoutNotice cartSavedLocally={cartSavedLocally} />
        </div>
      </div>
    );
  }

  if (paymentState === 'success' || paymentState === 'failed') {
    const succeeded = paymentState === 'success';
    return (
      <div className="checkout-page checkout-state-page">
        <div className={`checkout-result-card ${succeeded ? 'is-success' : 'is-failed'}`}>
          <div className="checkout-result-icon">
            {succeeded ? <CheckCircle2 size={34} /> : <AlertCircle size={34} />}
          </div>
          <span className="section-tag">Payment status</span>
          <h1>{succeeded ? 'Checkout flow complete' : 'We could not complete that payment'}</h1>
          <p>
            {succeeded
              ? `No payment was charged and no order was placed. Your total was ${formatINR(totals.total)}.`
              : 'No payment was made. You can try again or return to your cart.'}
          </p>
          <CheckoutNotice cartSavedLocally={cartSavedLocally} />
          <div className="checkout-result-actions">
            {succeeded ? (
              <Link to="/products" className="btn btn-primary">Continue Shopping <ArrowRight size={17} /></Link>
            ) : (
              <>
                <button type="button" className="btn btn-primary" onClick={() => setPaymentState('form')}>
                  Retry Payment <ArrowRight size={17} />
                </button>
                <Link to="/cart" className="btn btn-outline">Back to Cart</Link>
                <Link to="/products" className="checkout-text-link">Continue Shopping</Link>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="checkout-page">
      <div className="container checkout-container">
        <header className="checkout-page-header">
          <Link to="/cart" className="checkout-back-link"><ArrowLeft size={16} /> Back to Cart</Link>
          <span className="section-tag">Thoughtfully chosen. Securely delivered.</span>
          <h1>Complete Your Purchase</h1>
          <p>Share your delivery details, then continue securely to payment.</p>
        </header>

        <div className="checkout-layout">
          <div className="checkout-main-column">
            <section className="checkout-panel">
              <div className="checkout-panel-heading">
                <span className="checkout-step">01</span>
                <div>
                  <h2>Customer & delivery details</h2>
                  <p>Where should we deliver your carpet?</p>
                </div>
              </div>
              <div className="checkout-form-grid">
                <label className="checkout-field">
                  <span>Full name <b>*</b></span>
                  <input id="checkout-fullName" name="fullName" autoComplete="name" value={customer.fullName} onChange={updateCustomer} required />
                </label>
                <label className="checkout-field">
                  <span>Email address <b>*</b></span>
                  <input id="checkout-email" name="email" type="email" autoComplete="email" value={customer.email} onChange={updateCustomer} required />
                </label>
                <label className="checkout-field">
                  <span>Mobile number <b>*</b></span>
                  <input id="checkout-mobile" name="mobile" type="tel" inputMode="tel" autoComplete="tel" maxLength="14" placeholder="10-digit mobile number" value={customer.mobile} onChange={updateCustomer} required />
                </label>
                <label className="checkout-field">
                  <span>House / flat number <b>*</b></span>
                  <input id="checkout-house" name="house" autoComplete="address-line1" value={customer.house} onChange={updateCustomer} required />
                </label>
                <label className="checkout-field checkout-field-wide">
                  <span>Street / area <b>*</b></span>
                  <input id="checkout-street" name="street" autoComplete="address-line2" value={customer.street} onChange={updateCustomer} required />
                </label>
                <label className="checkout-field">
                  <span>City <b>*</b></span>
                  <input id="checkout-city" name="city" autoComplete="address-level2" value={customer.city} onChange={updateCustomer} required />
                </label>
                <label className="checkout-field">
                  <span>State <b>*</b></span>
                  <input id="checkout-state" name="state" autoComplete="address-level1" value={customer.state} onChange={updateCustomer} required />
                </label>
                <label className="checkout-field">
                  <span>PIN code <b>*</b></span>
                  <input id="checkout-pinCode" name="pinCode" inputMode="numeric" autoComplete="postal-code" maxLength="6" value={customer.pinCode} onChange={updateCustomer} required />
                </label>
              </div>
              {formError && !paymentModalOpen && (
                <p className="checkout-inline-error checkout-customer-error" role="alert">
                  <AlertCircle size={17} />{formError}
                </p>
              )}
            </section>

            {paymentModalOpen && (
              <div
                className="checkout-payment-overlay"
                role="presentation"
                onMouseDown={(event) => {
                  if (event.target === event.currentTarget) setPaymentModalOpen(false);
                }}
              >
                <section
                  className="checkout-payment-dialog"
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="checkout-payment-title"
                >
                  <div className="checkout-dialog-header">
                    <div className="checkout-panel-heading">
                      <span className="checkout-step">02</span>
                      <div>
                        <h2 id="checkout-payment-title">Choose payment method</h2>
                        <p>Select how you would like to pay.</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="checkout-dialog-close"
                      aria-label="Close payment methods"
                      onClick={() => {
                        setPaymentModalOpen(false);
                        setFormError('');
                      }}
                    >
                      <X size={20} />
                    </button>
                  </div>
              <div className="payment-method-tabs" role="tablist" aria-label="Payment method">
                {PAYMENT_METHODS.map(({ id, label, Icon }) => (
                  <button
                    className={`payment-tab ${paymentMethod === id ? 'selected' : ''}`}
                    type="button"
                    role="tab"
                    aria-selected={paymentMethod === id}
                    key={id}
                    onClick={() => {
                      setPaymentMethod(id);
                      setFormError('');
                    }}
                  >
                    <Icon size={18} /><span>{label}</span>
                  </button>
                ))}
              </div>

              {!paymentMethod ? (
                <div className="payment-prompt">Choose a method above to see its payment details.</div>
              ) : (
                <div className="payment-method-content">
                  {paymentMethod === 'upi' && (
                    <div className="upi-demo-layout">
                      <label className="checkout-field">
                        <span>UPI ID <b>*</b></span>
                        <input name="upiId" autoComplete="off" placeholder="name@bank" value={paymentDetails.upiId} onChange={updatePaymentDetails} />
                        <small>Enter your UPI ID.</small>
                      </label>
                      <div className="demo-qr-card" aria-label="Non-payable QR code illustration">
                        <div className="demo-qr-grid">
                          {Array.from({ length: 81 }, (_, index) => (
                            <span className={(index * 7 + Math.floor(index / 3)) % 5 < 2 ? 'filled' : ''} key={index} />
                          ))}
                          <i className="qr-corner qr-corner-one" />
                          <i className="qr-corner qr-corner-two" />
                          <i className="qr-corner qr-corner-three" />
                        </div>
                        <span>QR CODE · NOT PAYABLE</span>
                      </div>
                    </div>
                  )}
                  {paymentMethod === 'card' && (
                    <div className="checkout-form-grid card-demo-fields">
                      <label className="checkout-field checkout-field-wide">
                        <span>Cardholder name <b>*</b></span>
                        <input name="cardholder" autoComplete="off" placeholder="Name on card" value={paymentDetails.cardholder} onChange={updatePaymentDetails} />
                      </label>
                      <label className="checkout-field checkout-field-wide">
                        <span>Card number <b>*</b></span>
                        <input name="cardNumber" inputMode="numeric" autoComplete="off" maxLength="23" placeholder="0000 0000 0000 0000" value={paymentDetails.cardNumber} onChange={updatePaymentDetails} />
                      </label>
                      <label className="checkout-field">
                        <span>Expiry date <b>*</b></span>
                        <input name="expiry" autoComplete="off" maxLength="5" placeholder="MM/YY" value={paymentDetails.expiry} onChange={updatePaymentDetails} />
                      </label>
                      <label className="checkout-field">
                        <span>CVV <b>*</b></span>
                        <input name="cvv" inputMode="numeric" autoComplete="off" maxLength="4" placeholder="000" value={paymentDetails.cvv} onChange={updatePaymentDetails} />
                      </label>
                    </div>
                  )}
                  {paymentMethod === 'netbanking' && (
                    <label className="checkout-field">
                      <span>Select your bank <b>*</b></span>
                      <select name="bank" value={paymentDetails.bank} onChange={updatePaymentDetails}>
                        <option value="">Choose a bank</option>
                        <option value="state-bank">State Bank of India</option>
                        <option value="hdfc">HDFC Bank</option>
                        <option value="icici">ICICI Bank</option>
                        <option value="axis">Axis Bank</option>
                      </select>
                    </label>
                  )}
                  {paymentMethod === 'wallet' && (
                    <label className="checkout-field">
                      <span>Select a wallet <b>*</b></span>
                      <select name="wallet" value={paymentDetails.wallet} onChange={updatePaymentDetails}>
                        <option value="">Choose a wallet</option>
                        <option value="paytm">Paytm</option>
                        <option value="amazon-pay">Amazon Pay</option>
                        <option value="phonepe">PhonePe</option>
                      </select>
                    </label>
                  )}
                  <div className="demo-credentials-notice">
                    <ShieldCheck size={17} />
                    <span>Do not enter real payment credentials. Details are not sent or saved.</span>
                  </div>
                </div>
              )}
                  {formError && (
                    <p className="checkout-inline-error" role="alert">
                      <AlertCircle size={17} />{formError}
                    </p>
                  )}
                  <div className="checkout-submit-row">
                    <button
                      type="button"
                      className="btn btn-primary checkout-pay-button"
                      onClick={(event) => processPayment(event)}
                    >
                      PAY NOW · {formatINR(totals.total)} <ArrowRight size={18} />
                    </button>
                    <button
                      type="button"
                      className="checkout-fail-demo"
                      onClick={(event) => processPayment(event, 'failed')}
                    >
                      Payment issue?
                    </button>
                  </div>
                  <p className="checkout-safe-note"><LockKeyhole size={14} /> No payment is charged or saved.</p>
                </section>
              </div>
            )}
          </div>

          <aside className="checkout-order-column">
            <section className="checkout-panel checkout-order-panel">
              <div className="checkout-order-title">
                <div>
                  <span className="section-tag">Your selection</span>
                  <h2>Order summary</h2>
                </div>
                <span className="checkout-item-count">{cartItems.reduce((n, item) => n + (Number(item.quantity) || 0), 0)} items</span>
              </div>
              <div className="checkout-order-items">
                {cartItems.map((item) => (
                  <article className="checkout-order-item" key={item.id}>
                    <div className="checkout-order-image-wrap">
                      <img src={item.image} alt={item.name} />
                      <span>{item.quantity}</span>
                    </div>
                    <div className="checkout-order-item-copy">
                      <h3>{item.name}</h3>
                      {item.dimensions && <p>{item.dimensions}</p>}
                      <span>{formatINR(item.price)} each</span>
                    </div>
                    <strong>{formatINR((Number(item.price) || 0) * (Number(item.quantity) || 0))}</strong>
                  </article>
                ))}
              </div>
              <div className="checkout-total-lines">
                <div><span>Subtotal</span><strong>{formatINR(totals.subtotal)}</strong></div>
                <div><span>Delivery</span><strong>{totals.delivery === 0 ? '₹0' : formatINR(totals.delivery)}</strong></div>
                {totals.discount > 0 && <div className="checkout-savings"><span>Discount</span><strong>−{formatINR(totals.discount)}</strong></div>}
                <div className="checkout-grand-total"><span>Payable total</span><strong>{formatINR(totals.total)}</strong></div>
              </div>
              <div className="checkout-order-assurance"><ShieldCheck size={17} /> Carefully packed for safe delivery</div>
              <button
                type="button"
                className="btn btn-primary checkout-pay-button checkout-summary-pay-button"
                onClick={openPaymentMethods}
              >
                PAY NOW · {formatINR(totals.total)} <ArrowRight size={18} />
              </button>
              <p className="checkout-safe-note"><LockKeyhole size={14} /> No payment is charged or saved.</p>
            </section>
            <Link to="/cart" className="checkout-edit-cart"><ArrowLeft size={15} /> Review your cart</Link>
          </aside>
        </div>
      </div>
    </div>
  );
};

const CheckoutNotice = ({ cartSavedLocally }) => (
  <div className="checkout-demo-banner" role="note">
    <ShieldCheck size={17} />
    <span>
      {cartSavedLocally && 'Your cart is saved on this device because the backend is unavailable. '}
      No order was created and no payment was charged.
    </span>
  </div>
);

export default Checkout;
