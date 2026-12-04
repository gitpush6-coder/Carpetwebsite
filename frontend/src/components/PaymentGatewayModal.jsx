import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle,
  CreditCard,
  Landmark,
  Loader2,
  LockKeyhole,
  QrCode,
  ShieldCheck,
  Smartphone,
  Wallet,
  X,
} from 'lucide-react';
import './PaymentGatewayModal.css';

const PAYMENT_METHODS = [
  { id: 'upi', label: 'UPI', detail: 'Apps or UPI ID', Icon: Smartphone },
  { id: 'qr', label: 'QR Code', detail: 'View QR illustration', Icon: QrCode },
  { id: 'card', label: 'Cards', detail: 'Credit or debit', Icon: CreditCard },
  { id: 'bank', label: 'Net Banking', detail: 'Choose a bank', Icon: Landmark },
  { id: 'wallet', label: 'Wallets', detail: 'Digital wallets', Icon: Wallet },
];

const UPI_APPS = [
  { id: 'google-pay', label: 'Google Pay', mark: 'G' },
  { id: 'phonepe', label: 'PhonePe', mark: 'P' },
  { id: 'paytm', label: 'Paytm', mark: 'Pay' },
];

const BANKS = ['State Bank of India', 'HDFC Bank', 'ICICI Bank', 'Axis Bank'];
const WALLETS = ['PhonePe Wallet', 'Paytm Wallet', 'Amazon Pay', 'PayPal'];

const formatAmount = (amount) =>
  `₹${Number(amount || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;

const PaymentGatewayModal = ({ open, amount, onClose }) => {
  const [selectedMethod, setSelectedMethod] = useState('upi');
  const [selectedOption, setSelectedOption] = useState('');
  const [screen, setScreen] = useState('methods');
  const [demoOutcome, setDemoOutcome] = useState('');
  const [isPreparing, setIsPreparing] = useState(false);
  const [isClosing, setIsClosing] = useState(false);
  const timerRef = useRef(null);
  const closeTimerRef = useRef(null);
  const closingRef = useRef(false);

  const requestClose = () => {
    if (closingRef.current) return;

    closingRef.current = true;
    setIsClosing(true);
    closeTimerRef.current = window.setTimeout(onClose, 170);
  };

  useEffect(() => {
    if (!open) return undefined;

    const previousOverflow = document.body.style.overflow;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') requestClose();
    };

    setSelectedMethod('upi');
    setSelectedOption('');
    setScreen('methods');
    setDemoOutcome('');
    setIsPreparing(false);
    setIsClosing(false);
    closingRef.current = false;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
      if (timerRef.current) window.clearTimeout(timerRef.current);
      if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
    };
  }, [open, onClose]);

  if (!open) return null;

  const selectMethod = (method) => {
    setSelectedMethod(method);
    setSelectedOption('');
  };

  const continueToOutcomePreview = () => {
    setIsPreparing(true);
    timerRef.current = window.setTimeout(() => {
      setIsPreparing(false);
      setScreen('outcomes');
    }, 450);
  };

  const renderMethodPanel = () => {
    if (selectedMethod === 'upi') {
      return (
        <div className="payment-demo-method-panel">
          <div className="payment-demo-panel-heading">
            <div>
              <span className="payment-demo-eyebrow">PAY WITH UPI</span>
              <h3>Choose a UPI app</h3>
            </div>
            <span className="payment-demo-mini-badge">UPI</span>
          </div>
          <div className="payment-demo-choice-grid upi-app-grid">
            {UPI_APPS.map((app) => (
              <button
                type="button"
                key={app.id}
                className={`payment-demo-choice ${selectedOption === app.id ? 'selected' : ''}`}
                aria-pressed={selectedOption === app.id}
                onClick={() => setSelectedOption(app.id)}
              >
                <span className={`payment-demo-app-mark ${app.id}`}>{app.mark}</span>
                <span>{app.label}</span>
                {selectedOption === app.id && <CheckCircle size={17} />}
              </button>
            ))}
          </div>
          <div className="payment-demo-divider"><span>OR ENTER UPI ID</span></div>
          <label className="payment-demo-label" htmlFor="demo-upi-id">UPI ID</label>
          <div className="payment-demo-input-wrap">
            <input
              id="demo-upi-id"
              type="text"
              className="payment-demo-input"
              placeholder="name@bank"
              autoComplete="off"
              aria-describedby="payment-demo-disclaimer"
            />
            <span className="payment-demo-input-suffix">VPA</span>
          </div>
        </div>
      );
    }

    if (selectedMethod === 'qr') {
      return (
        <div className="payment-demo-method-panel">
          <div className="payment-demo-panel-heading">
            <div>
              <span className="payment-demo-eyebrow">QR PAYMENT</span>
              <h3>QR code illustration</h3>
            </div>
            <span className="payment-demo-mini-badge">ILLUSTRATION</span>
          </div>
          <div className="payment-demo-qr-layout">
            <div className="payment-demo-qr-placeholder" aria-label="Non-scannable QR code illustration">
              <QrCode size={64} strokeWidth={1.4} />
              <strong>QR CODE</strong>
              <span>NOT SCANNABLE</span>
            </div>
            <div className="payment-demo-qr-copy">
              <strong>{formatAmount(amount)}</strong>
              <p>This is a visual placeholder only. No QR payload is generated and no payment can be made from it.</p>
            </div>
          </div>
        </div>
      );
    }

    if (selectedMethod === 'card') {
      return (
        <div className="payment-demo-method-panel">
          <div className="payment-demo-panel-heading">
            <div>
              <span className="payment-demo-eyebrow">CARD PAYMENT</span>
              <h3>Credit or debit card</h3>
            </div>
            <CreditCard size={24} className="payment-demo-heading-icon" />
          </div>
          <p className="payment-demo-inline-warning">
            Do not enter real card details; nothing is sent or saved.
          </p>
          <label className="payment-demo-label" htmlFor="demo-cardholder">Cardholder name</label>
          <input
            id="demo-cardholder"
            type="text"
            className="payment-demo-input"
            placeholder="Name on card"
            autoComplete="off"
          />
          <label className="payment-demo-label" htmlFor="demo-card-number">Card number</label>
          <div className="payment-demo-input-wrap">
            <input
              id="demo-card-number"
              type="text"
              className="payment-demo-input"
              placeholder="0000 0000 0000 0000"
              inputMode="numeric"
              autoComplete="off"
            />
            <CreditCard size={18} className="payment-demo-input-icon" />
          </div>
          <div className="payment-demo-form-row">
            <div>
              <label className="payment-demo-label" htmlFor="demo-card-expiry">Expiry</label>
              <input
                id="demo-card-expiry"
                type="text"
                className="payment-demo-input"
                placeholder="MM / YY"
                autoComplete="off"
              />
            </div>
            <div>
              <label className="payment-demo-label" htmlFor="demo-card-cvv">Security code</label>
              <input
                id="demo-card-cvv"
                type="password"
                className="payment-demo-input"
                placeholder="CVV"
                inputMode="numeric"
                autoComplete="off"
              />
            </div>
          </div>
        </div>
      );
    }

    if (selectedMethod === 'bank') {
      return (
        <div className="payment-demo-method-panel">
          <div className="payment-demo-panel-heading">
            <div>
              <span className="payment-demo-eyebrow">BANK PAYMENT</span>
              <h3>Select your bank</h3>
            </div>
            <Landmark size={24} className="payment-demo-heading-icon" />
          </div>
          <div className="payment-demo-choice-grid">
            {BANKS.map((bank) => (
              <button
                type="button"
                key={bank}
                className={`payment-demo-choice payment-demo-bank-choice ${selectedOption === bank ? 'selected' : ''}`}
                aria-pressed={selectedOption === bank}
                onClick={() => setSelectedOption(bank)}
              >
                <Landmark size={18} />
                <span>{bank}</span>
                {selectedOption === bank && <CheckCircle size={17} />}
              </button>
            ))}
          </div>
        </div>
      );
    }

    return (
      <div className="payment-demo-method-panel">
        <div className="payment-demo-panel-heading">
          <div>
            <span className="payment-demo-eyebrow">WALLET PAYMENT</span>
            <h3>Choose a wallet</h3>
          </div>
          <Wallet size={24} className="payment-demo-heading-icon" />
        </div>
        <div className="payment-demo-choice-grid">
          {WALLETS.map((wallet) => (
            <button
              type="button"
              key={wallet}
              className={`payment-demo-choice payment-demo-bank-choice ${selectedOption === wallet ? 'selected' : ''}`}
              aria-pressed={selectedOption === wallet}
              onClick={() => setSelectedOption(wallet)}
            >
              <Wallet size={18} />
              <span>{wallet}</span>
              {selectedOption === wallet && <CheckCircle size={17} />}
            </button>
          ))}
        </div>
      </div>
    );
  };

  const chooseOutcome = (outcome) => {
    setDemoOutcome(outcome);
    setScreen('result');
  };

  const resultContent = {
    success: {
      title: 'Checkout flow complete',
      message: 'No payment was charged and no order was placed.',
      status: 'NOT CHARGED',
      Icon: CheckCircle,
    },
    failure: {
      title: 'Payment not completed',
      message: 'No payment was attempted and no order was placed.',
      status: 'NOT CHARGED',
      Icon: AlertCircle,
    },
    cancelled: {
      title: 'Checkout cancelled',
      message: 'No order was placed and no payment was charged.',
      status: 'CANCELLED',
      Icon: X,
    },
  }[demoOutcome];
  const ResultIcon = resultContent?.Icon;

  return (
    <div
      className={`payment-prototype-overlay ${isClosing ? 'closing' : ''}`}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) requestClose();
      }}
    >
      <section
        className="payment-prototype-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="payment-prototype-title"
        aria-describedby="payment-demo-disclaimer"
      >
        <header className="payment-prototype-header">
          <div className="payment-prototype-brand">
            <span className="payment-prototype-brand-icon"><ShieldCheck size={22} /></span>
            <div>
              <strong id="payment-prototype-title">Sultan Carpet Atelier</strong>
              <span><LockKeyhole size={13} /> Secure payment options</span>
            </div>
          </div>
          <div className="payment-prototype-header-actions">
            <button type="button" className="payment-prototype-close" aria-label="Close payment options" onClick={requestClose}>
              <X size={20} />
            </button>
          </div>
        </header>

        <div className="payment-prototype-amount">
          <div>
            <span>AMOUNT DUE</span>
            <strong>{formatAmount(amount)}</strong>
          </div>
          <div className="payment-prototype-secure-label">
            <ShieldCheck size={17} />
            <span>Secure checkout design</span>
          </div>
        </div>

        <div className="payment-prototype-disclaimer" id="payment-demo-disclaimer" role="note">
          No payment is processed, no order is submitted, and entered details are not sent or saved.
        </div>

        {screen === 'methods' && (
          <>
            <div className="payment-prototype-layout">
              <nav className="payment-prototype-nav" aria-label="Payment methods">
                {PAYMENT_METHODS.map(({ id, label, detail, Icon }) => (
                  <button
                    type="button"
                    key={id}
                    className={`payment-prototype-nav-item ${selectedMethod === id ? 'active' : ''}`}
                    aria-pressed={selectedMethod === id}
                    onClick={() => selectMethod(id)}
                  >
                    <Icon size={19} />
                    <span className="payment-prototype-nav-copy">
                      <strong>{label}</strong>
                      <small>{detail}</small>
                    </span>
                    <ArrowRight size={15} className="payment-prototype-nav-arrow" />
                  </button>
                ))}
              </nav>

              <div className="payment-prototype-panel">
                {renderMethodPanel()}
                <button
                  type="button"
                  className="payment-prototype-primary"
                  onClick={continueToOutcomePreview}
                  disabled={isPreparing}
                >
                  {isPreparing ? (
                    <>
                      <Loader2 size={17} className="payment-prototype-spinner" />
                      Preparing…
                    </>
                  ) : (
                    <>
                      Continue
                      <ArrowRight size={17} />
                    </>
                  )}
                </button>
              </div>
            </div>
            <footer className="payment-prototype-footer">
              <ShieldCheck size={16} />
              <span>Payment methods shown are illustrative and are not connected to a provider.</span>
            </footer>
          </>
        )}

        {screen === 'outcomes' && (
          <div className="payment-prototype-outcomes">
            <button type="button" className="payment-prototype-back" onClick={() => setScreen('methods')}>
              <ArrowLeft size={16} /> Back to payment methods
            </button>
            <div className="payment-prototype-outcome-heading">
              <span className="payment-demo-eyebrow">PAYMENT STATUS</span>
              <h2>Checkout responses</h2>
              <p>No payment will be processed and no order will be submitted.</p>
            </div>
            <div className="payment-prototype-outcome-grid">
              <button type="button" className="payment-prototype-outcome success" onClick={() => chooseOutcome('success')}>
                <CheckCircle size={22} />
                <span><strong>Checkout complete</strong><small>No payment made</small></span>
                <ArrowRight size={16} />
              </button>
              <button type="button" className="payment-prototype-outcome failure" onClick={() => chooseOutcome('failure')}>
                <AlertCircle size={22} />
                <span><strong>Payment not completed</strong><small>No payment attempted</small></span>
                <ArrowRight size={16} />
              </button>
              <button type="button" className="payment-prototype-outcome cancelled" onClick={() => chooseOutcome('cancelled')}>
                <X size={22} />
                <span><strong>Checkout cancelled</strong><small>No order created</small></span>
                <ArrowRight size={16} />
              </button>
            </div>
          </div>
        )}

        {screen === 'result' && resultContent && (
          <div className={`payment-prototype-result ${demoOutcome}`}>
            <span className="payment-prototype-result-icon"><ResultIcon size={34} /></span>
            <span className="payment-prototype-result-badge">{resultContent.status} · NOT A TRANSACTION</span>
            <h2>{resultContent.title}</h2>
            <p>{resultContent.message}</p>
            <div className="payment-prototype-result-actions">
              <button type="button" className="payment-prototype-primary" onClick={() => setScreen('outcomes')}>
                Choose another response
                <ArrowRight size={17} />
              </button>
              <button type="button" className="payment-prototype-secondary" onClick={requestClose}>
                Close
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};

export default PaymentGatewayModal;
