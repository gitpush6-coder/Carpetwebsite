import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import api from '../services/api';
import { useAuth } from './AuthContext';

const CartContext = createContext();
const STORAGE_KEY_CART = 'sultan_carpet_cart';
const STORAGE_KEY_DEMO_CART = 'sultan_carpet_demo_cart';
const OBJECT_ID_PATTERN = /^[a-f\d]{24}$/i;
const DEMO_ID_PATTERN = /^demo-/i;

const isDemoItem = (item) =>
  Boolean(item?.isDemo) ||
  DEMO_ID_PATTERN.test(String(item?.id || item?._id || ''));

const readStoredItems = (storageKey) => {
  try {
    const saved = localStorage.getItem(storageKey);
    const items = saved ? JSON.parse(saved) : [];
    return Array.isArray(items) ? items : [];
  } catch {
    return [];
  }
};

const readStoredCart = () =>
  readStoredItems(STORAGE_KEY_CART).filter((item) => !isDemoItem(item));

const readStoredDemoCart = () =>
  readStoredItems(STORAGE_KEY_DEMO_CART)
    .filter(isDemoItem)
    .map((item) => ({ ...item, isDemo: true }));

const getCartItems = (response) => {
  const items = response.data?.data?.items;
  if (!Array.isArray(items)) {
    throw new Error('The server returned an invalid cart.');
  }

  return items.map((item) => ({
    id: String(item.productId),
    name: item.name,
    price: Number(item.price),
    image: item.image,
    dimensions: item.dimensions || '',
    quantity: Number(item.quantity),
    category: item.category || '',
    stock: Number(item.stock),
  }));
};

const getErrorMessage = (error) =>
  error.response?.data?.message || error.message || 'Unable to update your cart.';

export const CartProvider = ({ children }) => {
  const { isAuthenticated, token } = useAuth();
  const [realCartItems, setRealCartItems] = useState(readStoredCart);
  const [demoCartItems, setDemoCartItems] = useState(readStoredDemoCart);
  const [loading, setLoading] = useState(false);
  const [cartError, setCartError] = useState('');
  const realCartItemsRef = useRef(realCartItems);
  const demoCartItemsRef = useRef(demoCartItems);
  const wasAuthenticatedRef = useRef(isAuthenticated);

  const saveRealCart = (items) => {
    const safeItems = items.filter((item) => !isDemoItem(item));
    realCartItemsRef.current = safeItems;
    setRealCartItems(safeItems);
  };

  const saveDemoCart = (items) => {
    const safeItems = items
      .filter(isDemoItem)
      .map((item) => ({ ...item, isDemo: true }));
    demoCartItemsRef.current = safeItems;
    setDemoCartItems(safeItems);
  };

  useEffect(() => {
    realCartItemsRef.current = realCartItems;
    try {
      localStorage.setItem(
        STORAGE_KEY_CART,
        JSON.stringify(realCartItems.filter((item) => !isDemoItem(item)))
      );
    } catch (error) {
      console.error('Failed to persist real cart items to localStorage', error);
    }
  }, [realCartItems]);

  useEffect(() => {
    demoCartItemsRef.current = demoCartItems;
    try {
      localStorage.setItem(
        STORAGE_KEY_DEMO_CART,
        JSON.stringify(demoCartItems.filter(isDemoItem))
      );
    } catch (error) {
      console.error('Failed to persist demo cart items to localStorage', error);
    }
  }, [demoCartItems]);

  useEffect(() => {
    let active = true;
    const wasAuthenticated = wasAuthenticatedRef.current;
    wasAuthenticatedRef.current = isAuthenticated;

    if (!isAuthenticated || !token) {
      if (wasAuthenticated) {
        saveRealCart([]);
        setCartError('');
      }
      setLoading(false);
      return () => {
        active = false;
      };
    }

    const syncCart = async () => {
      setLoading(true);
      setCartError('');

      try {
        const guestItems = !wasAuthenticated
          ? realCartItemsRef.current.filter((item) => !isDemoItem(item))
          : [];
        const response =
          guestItems.length > 0
            ? await api.post(
                '/cart/merge',
                {
                  items: guestItems.map((item) => ({
                    productId: item.id,
                    quantity: item.quantity,
                  })),
                },
                { silent: true }
              )
            : await api.get('/cart', { silent: true });

        if (active) {
          saveRealCart(getCartItems(response));
        }
      } catch (error) {
        if (active) {
          setCartError(getErrorMessage(error));
          console.warn('Could not sync cart with the server:', getErrorMessage(error));
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    syncCart();
    return () => {
      active = false;
    };
  }, [isAuthenticated, token]);

  const refreshCart = async () => {
    if (!isAuthenticated || !token) {
      return realCartItemsRef.current;
    }

    setLoading(true);
    setCartError('');
    try {
      const response = await api.get('/cart', { silent: true });
      const items = getCartItems(response);
      saveRealCart(items);
      return items;
    } catch (error) {
      const message = getErrorMessage(error);
      setCartError(message);
      throw new Error(message);
    } finally {
      setLoading(false);
    }
  };

  const addToCart = async (product, quantity = 1) => {
    const productId = String(product?._id || product?.id || '');
    const addQuantity = Number(quantity);

    if (isDemoItem(product)) {
      if (!productId) {
        throw new Error('This carpet is missing its catalog ID.');
      }
      if (!Number.isInteger(addQuantity) || addQuantity < 1) {
        throw new Error('Choose a valid quantity.');
      }

      const currentQuantity =
        demoCartItemsRef.current.find((item) => item.id === productId)?.quantity || 0;
      if (product.stock !== undefined && currentQuantity + addQuantity > product.stock) {
        throw new Error(`Only ${product.stock} units are available.`);
      }

      const existing = demoCartItemsRef.current.find((item) => item.id === productId);
      const items = existing
        ? demoCartItemsRef.current.map((item) =>
            item.id === productId
              ? { ...item, quantity: item.quantity + addQuantity }
              : item
          )
        : [
            ...demoCartItemsRef.current,
            { ...product, id: productId, isDemo: true, quantity: addQuantity },
          ];
      setCartError('');
      saveDemoCart(items);
      return;
    }

    if (!OBJECT_ID_PATTERN.test(productId)) {
      throw new Error('This carpet does not have a valid catalog ID. Refresh the catalog and try again.');
    }
    if (!Number.isInteger(addQuantity) || addQuantity < 1) {
      throw new Error('Choose a valid quantity.');
    }

    const currentQuantity =
      realCartItemsRef.current.find((item) => item.id === productId)?.quantity || 0;
    if (product.stock !== undefined && currentQuantity + addQuantity > product.stock) {
      throw new Error(`Only ${product.stock} units are currently available.`);
    }

    setCartError('');
    if (isAuthenticated && token) {
      try {
        const response = await api.post(
          '/cart',
          { productId, quantity: addQuantity },
          { silent: true }
        );
        saveRealCart(getCartItems(response));
      } catch (error) {
        if (!error.response && error.request) {
          const existing = realCartItemsRef.current.find((item) => item.id === productId);
          const items = existing
            ? realCartItemsRef.current.map((item) =>
                item.id === productId
                  ? { ...item, quantity: item.quantity + addQuantity }
                  : item
              )
            : [...realCartItemsRef.current, { ...product, id: productId, quantity: addQuantity }];
          saveRealCart(items);
          setCartError('');
          return { savedLocally: true };
        }

        const message = getErrorMessage(error);
        setCartError(message);
        throw new Error(message);
      }
      return;
    }

    const existing = realCartItemsRef.current.find((item) => item.id === productId);
    const items = existing
      ? realCartItemsRef.current.map((item) =>
          item.id === productId
            ? { ...item, quantity: item.quantity + addQuantity }
            : item
        )
      : [...realCartItemsRef.current, { ...product, id: productId, quantity: addQuantity }];
    saveRealCart(items);
    return { savedLocally: false };
  };

  const removeFromCart = async (productId) => {
    setCartError('');
    const demoItem = demoCartItemsRef.current.find((item) => item.id === productId);
    if (demoItem || DEMO_ID_PATTERN.test(String(productId))) {
      saveDemoCart(demoCartItemsRef.current.filter((item) => item.id !== productId));
      return;
    }

    if (isAuthenticated && token && OBJECT_ID_PATTERN.test(String(productId))) {
      try {
        const response = await api.delete(`/cart/${productId}`, { silent: true });
        saveRealCart(getCartItems(response));
        return;
      } catch (error) {
        const message = getErrorMessage(error);
        setCartError(message);
        throw new Error(message);
      }
    }

    saveRealCart(realCartItemsRef.current.filter((item) => item.id !== productId));
  };

  const updateQuantity = async (productId, quantity) => {
    const nextQuantity = Number(quantity);
    if (!Number.isInteger(nextQuantity)) {
      throw new Error('Choose a whole-number quantity.');
    }
    if (nextQuantity <= 0) {
      return removeFromCart(productId);
    }

    const demoItem = demoCartItemsRef.current.find((current) => current.id === productId);
    const item =
      demoItem ||
      realCartItemsRef.current.find((current) => current.id === productId);
    if (!item) {
      throw new Error('This item is no longer in your cart.');
    }
    if (item.stock !== undefined && nextQuantity > item.stock) {
      throw new Error(`Only ${item.stock} units are currently available.`);
    }

    setCartError('');
    if (demoItem) {
      saveDemoCart(
        demoCartItemsRef.current.map((current) =>
          current.id === productId ? { ...current, quantity: nextQuantity } : current
        )
      );
      return;
    }

    if (isAuthenticated && token && OBJECT_ID_PATTERN.test(String(productId))) {
      try {
        const response = await api.put(
          `/cart/${productId}`,
          { quantity: nextQuantity },
          { silent: true }
        );
        saveRealCart(getCartItems(response));
        return;
      } catch (error) {
        const message = getErrorMessage(error);
        setCartError(message);
        throw new Error(message);
      }
    }

    saveRealCart(
      realCartItemsRef.current.map((current) =>
        current.id === productId ? { ...current, quantity: nextQuantity } : current
      )
    );
  };

  const clearCart = async () => {
    setCartError('');
    if (isAuthenticated && token) {
      try {
        await api.delete('/cart', { silent: true });
      } catch (error) {
        const message = getErrorMessage(error);
        setCartError(message);
        throw new Error(message);
      }
    }

    saveRealCart([]);
    saveDemoCart([]);
  };

  const cartItems = [...realCartItems, ...demoCartItems];
  const realCartCount = realCartItems.reduce(
    (total, item) => total + (Number(item.quantity) || 0),
    0
  );
  const demoCartCount = demoCartItems.reduce(
    (total, item) => total + (Number(item.quantity) || 0),
    0
  );
  const cartCount = cartItems.reduce(
    (total, item) => total + (Number(item.quantity) || 0),
    0
  );
  const realCartTotal = realCartItems.reduce(
    (total, item) =>
      total + (Number(item.price) || 0) * (Number(item.quantity) || 0),
    0
  );
  const demoCartTotal = demoCartItems.reduce(
    (total, item) =>
      total + (Number(item.price) || 0) * (Number(item.quantity) || 0),
    0
  );
  const cartTotal = cartItems.reduce(
    (total, item) => total + (Number(item.price) || 0) * (Number(item.quantity) || 0),
    0
  );

  return (
    <CartContext.Provider
      value={{
        cartItems,
        realCartItems,
        demoCartItems,
        addToCart,
        removeFromCart,
        updateQuantity,
        clearCart,
        refreshCart,
        cartCount,
        cartTotal,
        realCartCount,
        demoCartCount,
        realCartTotal,
        demoCartTotal,
        loading,
        cartError,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
};
