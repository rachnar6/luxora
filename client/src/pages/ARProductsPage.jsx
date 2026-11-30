import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import '@google/model-viewer';

import { useCart } from '../contexts/CartContext';
import { useAuth } from '../contexts/AuthContext';
import { useProducts } from '../contexts/ProductContext';
import NotificationToast from '../components/common/NotificationToast';

// ─── Sub-Component: 3D AR Viewer ──────────────────────────────────────────────
const ARViewer = ({ modelSrc, poster, alt }) => (
  <div style={{
    width: '100%', height: '480px', background: '#F7F7F7',
    borderRadius: '24px', overflow: 'hidden', position: 'relative',
    boxShadow: 'inset 0 0 20px rgba(0,0,0,0.02)',
  }}>
    <model-viewer
      key={modelSrc}
      src={modelSrc}
      poster={poster}
      alt={alt}
      ar
      ar-modes="webxr scene-viewer quick-look"
      camera-controls
      shadow-intensity="1"
      auto-rotate
      loading="eager"
      reveal="auto"
      style={{ display: 'block', width: '100%', height: '100%', backgroundColor: 'transparent' }}
    >
      <button
        slot="ar-button"
        style={{
          position: 'absolute', bottom: '24px', right: '24px',
          padding: '14px 28px', background: '#111', color: '#fff',
          border: 'none', borderRadius: '40px', cursor: 'pointer',
          fontSize: '14px', fontWeight: '600', boxShadow: '0 8px 20px rgba(0,0,0,0.25)',
        }}
      >
        👋 View in AR
      </button>
    </model-viewer>
  </div>
);

// ─── Default 3D Featured Products ──────────────────────────────────────────────
const FEATURED_AR_PRODUCTS = [
  {
    id: 'featured-1',
    nameKey: 'Eames Lounge Chair',
    name: 'Eames Lounge Chair',
    price: '₹1,24,999',
    category: 'Furniture',
    color: 'Black Leather',
    modelSrc: '/models/chair.glb',
    has3DModel: true,
    previewImg: 'https://modelviewer.dev/assets/ShopifyModels/Chair.png',
    description: 'The definitive 20th-century furniture icon. Features premium leather upholstery and a curved plywood shell for unparalleled comfort.',
  },
  {
    id: 'featured-2',
    nameKey: 'Toy Train Set',
    name: 'Toy Train Set',
    price: '₹3,499',
    category: 'Toys',
    color: 'Classic Red',
    modelSrc: '/models/train.glb',
    has3DModel: true,
    previewImg: 'https://modelviewer.dev/assets/ShopifyModels/ToyTrain.png',
    description: 'A timeless wooden collectible. Hand-painted with non-toxic dyes, this set is perfect for both play and shelf display.',
  },
  {
    id: 'featured-3',
    nameKey: 'Geo Planter',
    name: 'Geo Planter',
    price: '₹1,299',
    category: 'Home Decor',
    color: 'Concrete Gray',
    modelSrc: '/models/planter.glb',
    has3DModel: true,
    previewImg: 'https://modelviewer.dev/assets/ShopifyModels/GeoPlanter.png',
    description: 'Architectural elegance for your plants. This geometric planter features a raw concrete texture that complements modern interiors.',
  },
];

// ─── Main Page ─────────────────────────────────────────────────────────────────
export default function ARProductsPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const { addItem, buyNowItem, error: cartError } = useCart();
  const { products: dbProducts } = useProducts();

  // Build combined catalog of all store products
  const allProducts = useMemo(() => {
    const list = [...FEATURED_AR_PRODUCTS];
    if (dbProducts && dbProducts.length > 0) {
      dbProducts.forEach(p => {
        const already = list.some(item => item.name.toLowerCase() === p.name.toLowerCase());
        if (!already) {
          list.push({
            id: p._id,
            dbId: p._id,
            name: p.name,
            nameKey: p.name,
            price: `₹${Math.round(p.price).toLocaleString('en-IN')}`,
            category: p.category || 'General',
            color: p.brand || 'Original',
            previewImg: p.image,
            modelSrc: p.modelSrc || null,
            has3DModel: !!p.modelSrc,
            description: p.description || 'Quality product available at Luxora.',
            countInStock: p.countInStock,
          });
        }
      });
    }
    return list;
  }, [dbProducts]);

  // UI state
  const [selected, setSelected] = useState(FEATURED_AR_PRODUCTS[0]);
  const [mode, setMode] = useState('camera'); // default to camera for live visualization!
  const [cartLoading, setCartLoading] = useState(false);
  const [buyLoading, setBuyLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');

  // Handle URL params (?productId=...&mode=...)
  useEffect(() => {
    const paramId = searchParams.get('productId');
    const paramMode = searchParams.get('mode');
    if (paramId && allProducts.length > 0) {
      const found = allProducts.find(p => String(p.id) === String(paramId) || String(p.dbId) === String(paramId));
      if (found) {
        setSelected(found);
        if (paramMode) setMode(paramMode);
        else setMode('camera');
      }
    }
  }, [searchParams, allProducts]);

  // Toast
  const [showToast, setShowToast] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const [toastType, setToastType] = useState('info');

  // Virtual staging
  const [roomImage, setRoomImage] = useState(null);
  const [productPos, setProductPos] = useState({ x: 150, y: 150 });
  const [productSize, setProductSize] = useState(250);
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [opacity, setOpacity] = useState(100);

  // Camera AR
  const [cameraStream, setCameraStream] = useState(null);
  const [cameraError, setCameraError] = useState(null);
  const [camProductPos, setCamProductPos] = useState({ x: 100, y: 100 });
  const [camProductSize, setCamProductSize] = useState(220);
  const [camIsDragging, setCamIsDragging] = useState(false);
  const [camDragOffset, setCamDragOffset] = useState({ x: 0, y: 0 });
  const [camOpacity, setCamOpacity] = useState(85);
  const [facingMode, setFacingMode] = useState('environment');

  const canvasRef = useRef(null);
  const fileRef = useRef(null);
  const videoRef = useRef(null);
  const camViewRef = useRef(null);

  const showAlert = (msg, type = 'info') => {
    setToastMsg(msg);
    setToastType(type);
    setShowToast(true);
  };

  const findDbProduct = useCallback((arProduct) => {
    if (!dbProducts || dbProducts.length === 0) return null;
    if (arProduct.dbId) {
      return dbProducts.find(p => String(p._id) === String(arProduct.dbId)) || null;
    }
    const key = (arProduct.nameKey || arProduct.name).toLowerCase();
    return dbProducts.find(p => p.name?.toLowerCase().includes(key)) || null;
  }, [dbProducts]);

  // Cart handlers
  const handleAddToCart = async () => {
    if (!user) {
      showAlert('Please log in to add items to your bag.', 'error');
      setTimeout(() => navigate('/login'), 1500);
      return;
    }
    const dbProduct = findDbProduct(selected);
    if (!dbProduct) {
      showAlert(`"${selected.name}" is not yet available for purchase. Browse our catalogue!`, 'info');
      return;
    }
    if (dbProduct.countInStock < 1) {
      showAlert('This product is currently out of stock.', 'error');
      return;
    }
    setCartLoading(true);
    try {
      await addItem(dbProduct._id, 1);
      showAlert(`${selected.name} added to your bag! 🛍️`, 'success');
    } catch (err) {
      showAlert(cartError || err.message || 'Failed to add to cart.', 'error');
    } finally {
      setCartLoading(false);
    }
  };

  const handleBuyNow = async () => {
    if (!user) {
      showAlert('Please log in to continue.', 'error');
      setTimeout(() => navigate('/login'), 1500);
      return;
    }
    const dbProduct = findDbProduct(selected);
    if (!dbProduct) {
      showAlert(`"${selected.name}" is not yet listed. Explore our full catalogue!`, 'info');
      setTimeout(() => navigate('/products'), 1500);
      return;
    }
    if (dbProduct.countInStock < 1) {
      showAlert('This product is currently out of stock.', 'error');
      return;
    }
    setBuyLoading(true);
    try {
      await buyNowItem(dbProduct._id, 1);
      navigate('/checkout');
    } catch (err) {
      showAlert(cartError || err.message || 'Failed to process purchase.', 'error');
      setBuyLoading(false);
    }
  };

  const handleViewCart = () => navigate('/cart');

  // Camera helpers
  const startCamera = useCallback(async (facing = facingMode) => {
    if (cameraStream) {
      cameraStream.getTracks().forEach(t => t.stop());
      setCameraStream(null);
    }
    setCameraError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      setCameraStream(stream);
    } catch (err) {
      if (err.name === 'NotAllowedError') {
        setCameraError('Camera permission denied. Please allow camera access in your browser settings.');
      } else if (err.name === 'NotFoundError') {
        setCameraError('No camera found on this device.');
      } else {
        setCameraError(`Camera error: ${err.message}`);
      }
    }
  }, [cameraStream, facingMode]);

  const stopCamera = useCallback(() => {
    if (cameraStream) cameraStream.getTracks().forEach(t => t.stop());
    setCameraStream(null);
    setCameraError(null);
  }, [cameraStream]);

  useEffect(() => {
    if (videoRef.current && cameraStream) videoRef.current.srcObject = cameraStream;
  }, [cameraStream]);

  useEffect(() => {
    if (mode === 'camera' && !cameraStream) {
      startCamera();
    } else if (mode !== 'camera' && cameraStream) {
      stopCamera();
    }
  }, [mode]); // eslint-disable-line

  useEffect(() => () => { if (cameraStream) cameraStream.getTracks().forEach(t => t.stop()); }, []); // eslint-disable-line

  const toggleCamera = () => {
    const next = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(next);
    startCamera(next);
  };

  // Camera Drag
  const onCamMouseDown = (e) => {
    e.preventDefault();
    const rect = camViewRef.current.getBoundingClientRect();
    const cx = e.touches ? e.touches[0].clientX : e.clientX;
    const cy = e.touches ? e.touches[0].clientY : e.clientY;
    setCamIsDragging(true);
    setCamDragOffset({ x: cx - rect.left - camProductPos.x, y: cy - rect.top - camProductPos.y });
  };
  const onCamMouseMove = (e) => {
    if (!camIsDragging) return;
    const rect = camViewRef.current.getBoundingClientRect();
    const cx = e.touches ? e.touches[0].clientX : e.clientX;
    const cy = e.touches ? e.touches[0].clientY : e.clientY;
    setCamProductPos({ x: cx - rect.left - camDragOffset.x, y: cy - rect.top - camDragOffset.y });
  };
  const onCamMouseUp = () => setCamIsDragging(false);

  const captureARPhoto = () => {
    const video = videoRef.current;
    if (!video) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    if (facingMode === 'user') { ctx.translate(canvas.width, 0); ctx.scale(-1, 1); }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    if (facingMode === 'user') ctx.setTransform(1, 0, 0, 1, 0, 0);
    const camRect = camViewRef.current.getBoundingClientRect();
    const scaleX = canvas.width / camRect.width;
    const scaleY = canvas.height / camRect.height;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      ctx.globalAlpha = camOpacity / 100;
      ctx.drawImage(img, camProductPos.x * scaleX, camProductPos.y * scaleY, camProductSize * scaleX, camProductSize * scaleY);
      const link = document.createElement('a');
      link.download = `luxora-ar-${selected.name.replace(/[^a-zA-Z0-9]/g, '-')}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    };
    img.src = selected.previewImg;
  };

  // Virtual Staging Drag
  const handleRoomUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setRoomImage(URL.createObjectURL(file));
    setProductPos({ x: 150, y: 150 });
  };
  const onMouseDown = (e) => {
    e.preventDefault();
    const rect = canvasRef.current.getBoundingClientRect();
    const cx = e.touches ? e.touches[0].clientX : e.clientX;
    const cy = e.touches ? e.touches[0].clientY : e.clientY;
    setIsDragging(true);
    setDragOffset({ x: cx - rect.left - productPos.x, y: cy - rect.top - productPos.y });
  };
  const onMouseMove = (e) => {
    if (!isDragging) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const cx = e.touches ? e.touches[0].clientX : e.clientX;
    const cy = e.touches ? e.touches[0].clientY : e.clientY;
    setProductPos({ x: cx - rect.left - dragOffset.x, y: cy - rect.top - dragOffset.y });
  };
  const onMouseUp = () => setIsDragging(false);

  const saveImage = () => {
    const canvas = document.createElement('canvas');
    const container = canvasRef.current;
    canvas.width = container.offsetWidth;
    canvas.height = container.offsetHeight;
    const ctx = canvas.getContext('2d');
    const room = new Image();
    room.crossOrigin = 'anonymous';
    room.onload = () => {
      ctx.drawImage(room, 0, 0, canvas.width, canvas.height);
      const prod = new Image();
      prod.crossOrigin = 'anonymous';
      prod.onload = () => {
        ctx.globalAlpha = opacity / 100;
        ctx.drawImage(prod, productPos.x, productPos.y, productSize, productSize);
        const link = document.createElement('a');
        link.download = `luxora-design-${selected.name}.png`;
        link.href = canvas.toDataURL();
        link.click();
      };
      prod.src = selected.previewImg;
    };
    room.src = roomImage;
  };

  const tabBtn = (id) => ({
    padding: '12px 20px', borderRadius: '10px', border: 'none',
    background: mode === id ? (id === 'camera' ? '#7c3aed' : '#111') : 'transparent',
    color: mode === id ? '#fff' : '#111',
    boxShadow: mode === id ? '0 4px 12px rgba(0,0,0,0.15)' : 'none',
    cursor: 'pointer', fontWeight: '700', fontSize: '14px',
    transition: 'all 0.3s ease', whiteSpace: 'nowrap',
  });

  const dbProduct = findDbProduct(selected);
  const isAvailable = (dbProduct?.countInStock > 0) || (selected.countInStock > 0) || (selected.has3DModel);
  const isOutOfStock = dbProduct ? dbProduct.countInStock < 1 : false;

  const categories = useMemo(() => {
    const set = new Set(['All']);
    allProducts.forEach(p => { if (p.category) set.add(p.category); });
    return Array.from(set);
  }, [allProducts]);

  const filteredProducts = useMemo(() => {
    return allProducts.filter(p => {
      const matchCat = categoryFilter === 'All' || p.category === categoryFilter;
      const matchSearch = !searchQuery || p.name.toLowerCase().includes(searchQuery.toLowerCase());
      return matchCat && matchSearch;
    });
  }, [allProducts, categoryFilter, searchQuery]);

  // Action Buttons
  const ActionButtons = () => (
    <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center' }}>
      <button
        onClick={handleAddToCart}
        disabled={cartLoading || isOutOfStock}
        style={{
          flex: 1, padding: '16px 24px', background: isOutOfStock ? '#ccc' : '#111',
          color: '#fff', border: 'none', borderRadius: '14px', fontWeight: '700',
          cursor: cartLoading || isOutOfStock ? 'not-allowed' : 'pointer',
          fontSize: '15px', transition: '0.2s', minWidth: '140px',
        }}
      >
        {cartLoading ? '⏳ Adding…' : isOutOfStock ? '❌ Out of Stock' : '🛍️ Add to Bag'}
      </button>

      <button
        onClick={handleBuyNow}
        disabled={buyLoading || isOutOfStock}
        style={{
          flex: 1, padding: '16px 24px', background: 'transparent',
          border: `2px solid ${isOutOfStock ? '#ccc' : '#111'}`,
          color: isOutOfStock ? '#ccc' : '#111', borderRadius: '14px',
          fontWeight: '700', cursor: buyLoading || isOutOfStock ? 'not-allowed' : 'pointer',
          fontSize: '15px', transition: '0.2s', minWidth: '140px',
        }}
      >
        {buyLoading ? '⏳ Processing…' : '⚡ Buy Now'}
      </button>

      <button
        onClick={handleViewCart}
        style={{
          padding: '16px 20px', background: '#F5F5F5', border: 'none',
          borderRadius: '14px', fontWeight: '700', cursor: 'pointer',
          fontSize: '16px',
        }}
        title="View Cart"
      >
        🛒
      </button>
    </div>
  );

  return (
    <div style={{ maxWidth: '1200px', margin: '40px auto', padding: '0 24px', fontFamily: '"Inter", "Segoe UI", sans-serif', color: '#1A1A1A' }}>

      {showToast && (
        <NotificationToast message={toastMsg} type={toastType} onClose={() => setShowToast(false)} />
      )}

      {/* Page Header */}
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: '32px', flexWrap: 'wrap', gap: '20px' }}>
        <div>
          <h1 style={{ fontSize: '36px', fontWeight: '800', marginBottom: '8px', letterSpacing: '-1px' }}>
            Luxora Immersive AR Studio
          </h1>
          <p style={{ color: '#666', fontSize: '17px' }}>
            Try <strong>any product</strong> live in your room using real-time camera projection.
          </p>
        </div>
        <div style={{ display: 'flex', background: '#F0F0F0', padding: '5px', borderRadius: '14px', gap: '4px' }}>
          <button onClick={() => { setMode('camera'); startCamera(); }} style={tabBtn('camera')}>
            📷 Live Camera AR
          </button>
          <button onClick={() => setMode('tryroom')} style={tabBtn('tryroom')}>
            🖼️ Virtual Staging
          </button>
          <button onClick={() => setMode('viewer')} style={tabBtn('viewer')}>
            📐 Interactive 3D
          </button>
        </div>
      </header>

      {/* Catalog Search & Category Filters */}
      <div style={{ display: 'flex', gap: '12px', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap' }}>
        <input
          type="text"
          placeholder="🔍 Search all store products (Cosmetics, Apparel, Electronics...)"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          style={{
            flex: '1 1 300px', padding: '12px 18px', borderRadius: '12px',
            border: '1px solid #E0E0E0', fontSize: '14px', outline: 'none',
          }}
        />
        <div style={{ display: 'flex', gap: '8px', overflowX: 'auto', paddingBottom: '4px' }}>
          {categories.map(cat => (
            <button
              key={cat}
              onClick={() => setCategoryFilter(cat)}
              style={{
                padding: '8px 16px', borderRadius: '20px', fontSize: '13px', fontWeight: '600',
                border: categoryFilter === cat ? '1px solid #111' : '1px solid #E0E0E0',
                background: categoryFilter === cat ? '#111' : '#fff',
                color: categoryFilter === cat ? '#fff' : '#555',
                cursor: 'pointer', whiteSpace: 'nowrap',
              }}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Catalog Pills Navigation */}
      <nav style={{ display: 'flex', gap: '10px', marginBottom: '36px', overflowX: 'auto', paddingBottom: '10px' }}>
        {filteredProducts.slice(0, 25).map(p => (
          <button
            key={p.id}
            onClick={() => setSelected(p)}
            style={{
              flex: '0 0 auto', padding: '10px 20px', borderRadius: '40px',
              border: (selected.id === p.id || selected.dbId === p.id) ? '2px solid #7c3aed' : '1px solid #E5E5E5',
              background: (selected.id === p.id || selected.dbId === p.id) ? '#7c3aed' : '#fff',
              color: (selected.id === p.id || selected.dbId === p.id) ? '#fff' : '#111',
              cursor: 'pointer', fontSize: '13px', fontWeight: '600', transition: '0.2s',
              display: 'flex', alignItems: 'center', gap: '8px',
            }}
          >
            <img src={p.previewImg} alt="" style={{ width: '22px', height: '22px', objectFit: 'contain', borderRadius: '4px' }} onError={(e) => { e.target.style.display='none'; }} />
            <span style={{ maxWidth: '160px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</span>
          </button>
        ))}
      </nav>

      <main>

        {/* ── LIVE CAMERA AR (PRIMARY) ── */}
        {mode === 'camera' && (
          <div style={{ background: '#fff', borderRadius: '32px', border: '1px solid #F0F0F0', padding: '32px', boxShadow: '0 20px 60px rgba(0,0,0,0.04)' }}>
            
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
              <div>
                <h3 style={{ fontSize: '22px', fontWeight: '800', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                  📷 Live Space Visualization
                </h3>
                <p style={{ color: '#666', fontSize: '14px', margin: '4px 0 0' }}>
                  Viewing: <strong>{selected.name}</strong> • Point your camera to preview in your room
                </p>
              </div>

              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: '#F5F5F5', padding: '8px 14px', borderRadius: '10px' }}>
                  <label style={{ fontSize: '12px', fontWeight: '700', color: '#555' }}>Scale</label>
                  <input type="range" min="80" max="500" value={camProductSize} onChange={e => setCamProductSize(Number(e.target.value))} style={{ accentColor: '#7c3aed', width: '90px' }} />
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: '#F5F5F5', padding: '8px 14px', borderRadius: '10px' }}>
                  <label style={{ fontSize: '12px', fontWeight: '700', color: '#555' }}>Opacity</label>
                  <input type="range" min="30" max="100" value={camOpacity} onChange={e => setCamOpacity(Number(e.target.value))} style={{ accentColor: '#7c3aed', width: '90px' }} />
                </div>

                <button onClick={toggleCamera} title="Flip camera" style={{ padding: '8px 14px', background: '#F5F5F5', border: 'none', borderRadius: '10px', cursor: 'pointer', fontWeight: '600' }}>
                  🔄 Flip
                </button>

                {cameraStream && (
                  <button onClick={captureARPhoto} style={{ padding: '8px 16px', background: '#111', color: '#fff', border: 'none', borderRadius: '10px', cursor: 'pointer', fontWeight: '700', fontSize: '13px' }}>
                    📸 Snap Photo
                  </button>
                )}

                {cameraStream && (
                  <button onClick={stopCamera} style={{ padding: '8px 14px', background: '#fee2e2', color: '#dc2626', border: 'none', borderRadius: '10px', cursor: 'pointer', fontWeight: '600', fontSize: '13px' }}>
                    ■ Stop
                  </button>
                )}
              </div>
            </div>

            {/* Error Message */}
            {cameraError && (
              <div style={{ background: '#FEF2F2', border: '1px solid #FECACA', borderRadius: '20px', padding: '36px', textAlign: 'center', margin: '20px 0' }}>
                <div style={{ fontSize: '48px', marginBottom: '12px' }}>🚫</div>
                <h4 style={{ fontSize: '18px', fontWeight: '700', color: '#DC2626', marginBottom: '6px' }}>Camera Access Required</h4>
                <p style={{ color: '#6B7280', fontSize: '15px', maxWidth: '440px', margin: '0 auto 20px' }}>{cameraError}</p>
                <button onClick={() => startCamera()} style={{ padding: '12px 30px', background: '#7c3aed', color: '#fff', border: 'none', borderRadius: '30px', fontWeight: '700', cursor: 'pointer' }}>
                  Grant Permission & Retry
                </button>
              </div>
            )}

            {/* Start Button */}
            {!cameraStream && !cameraError && (
              <div style={{ border: '3px dashed #E5E5E5', borderRadius: '24px', padding: '80px 24px', textAlign: 'center', background: '#FAFAFA', margin: '20px 0' }}>
                <div style={{ fontSize: '64px', marginBottom: '20px' }}>📷</div>
                <h3 style={{ fontSize: '24px', fontWeight: '800', marginBottom: '10px' }}>Live AR Camera Preview</h3>
                <p style={{ color: '#777', maxWidth: '460px', margin: '0 auto 28px', fontSize: '16px' }}>
                  Project <strong>{selected.name}</strong> directly onto your room or environment through your camera in real time.
                </p>
                <button
                  onClick={() => startCamera()}
                  style={{
                    padding: '16px 44px', background: 'linear-gradient(135deg, #7c3aed, #4f46e5)',
                    color: '#fff', border: 'none', borderRadius: '40px', fontWeight: '800',
                    fontSize: '16px', cursor: 'pointer', boxShadow: '0 8px 24px rgba(124,58,237,0.3)',
                  }}
                >
                  📷 Turn On Camera
                </button>
              </div>
            )}

            {/* Live Camera Feed */}
            {cameraStream && !cameraError && (
              <div
                ref={camViewRef}
                onMouseMove={onCamMouseMove} onMouseUp={onCamMouseUp} onMouseLeave={onCamMouseUp}
                onTouchMove={onCamMouseMove} onTouchEnd={onCamMouseUp}
                style={{
                  position: 'relative', width: '100%', height: '580px', borderRadius: '24px',
                  overflow: 'hidden', background: '#000', cursor: camIsDragging ? 'grabbing' : 'default',
                }}
              >
                <video
                  ref={videoRef}
                  autoPlay playsInline muted
                  style={{ width: '100%', height: '100%', objectFit: 'cover', transform: facingMode === 'user' ? 'scaleX(-1)' : 'none' }}
                />
                
                {/* Draggable Product Overlay */}
                <img
                  src={selected.previewImg}
                  alt={selected.name}
                  onMouseDown={onCamMouseDown}
                  onTouchStart={onCamMouseDown}
                  draggable={false}
                  style={{
                    position: 'absolute', left: camProductPos.x, top: camProductPos.y,
                    width: camProductSize, height: camProductSize, objectFit: 'contain',
                    opacity: camOpacity / 100, filter: 'drop-shadow(0 18px 35px rgba(0,0,0,0.65))',
                    cursor: 'grab', touchAction: 'none', userSelect: 'none',
                    transition: camIsDragging ? 'none' : 'width 0.15s, height 0.15s',
                  }}
                />

                {/* Live Badge */}
                <div style={{
                  position: 'absolute', top: '20px', left: '20px',
                  background: 'rgba(0,0,0,0.65)', backdropFilter: 'blur(10px)',
                  color: '#fff', padding: '8px 16px', borderRadius: '40px',
                  fontSize: '13px', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '8px',
                }}>
                  <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#22c55e', display: 'inline-block' }} />
                  LIVE · {selected.name}
                </div>

                {/* Drag Hint */}
                <div style={{
                  position: 'absolute', bottom: '20px', left: '50%', transform: 'translateX(-50%)',
                  background: 'rgba(255,255,255,0.92)', color: '#111', padding: '10px 22px',
                  borderRadius: '40px', fontSize: '13px', fontWeight: '700',
                  backdropFilter: 'blur(8px)', boxShadow: '0 4px 16px rgba(0,0,0,0.15)',
                  whiteSpace: 'nowrap',
                }}>
                  👆 Drag to position • Sliders above to resize
                </div>
              </div>
            )}

            {/* Bottom Product Info & Buy Action Strip */}
            <div style={{ marginTop: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '20px 24px', background: '#F9F9F9', borderRadius: '20px', flexWrap: 'wrap', gap: '16px' }}>
              <div>
                <p style={{ fontWeight: '800', fontSize: '19px', margin: 0 }}>{selected.name}</p>
                <p style={{ color: '#666', fontSize: '15px', margin: '4px 0 0' }}>
                  {selected.price} • {selected.category}
                </p>
              </div>
              <ActionButtons />
            </div>

          </div>
        )}

        {/* ── VIRTUAL STAGING VIEW ── */}
        {mode === 'tryroom' && (
          <div style={{ background: '#fff', borderRadius: '32px', border: '1px solid #F0F0F0', padding: '32px', boxShadow: '0 20px 60px rgba(0,0,0,0.04)' }}>
            {!roomImage ? (
              <div onClick={() => fileRef.current.click()} style={{ border: '3px dashed #E5E5E5', borderRadius: '24px', padding: '100px 24px', textAlign: 'center', cursor: 'pointer', backgroundColor: '#FAFAFA' }}>
                <div style={{ fontSize: '64px', marginBottom: '24px' }}>🛋️</div>
                <h3 style={{ fontSize: '22px', fontWeight: '700', marginBottom: '12px' }}>Upload Room Photo</h3>
                <p style={{ color: '#888', maxWidth: '440px', margin: '0 auto 30px', fontSize: '16px' }}>
                  Upload a photo of your interior. Our studio will project <strong>{selected.name}</strong> onto your living space.
                </p>
                <button style={{ padding: '14px 40px', background: '#111', color: '#fff', border: 'none', borderRadius: '40px', fontWeight: '600', fontSize: '15px' }}>
                  Select Photo
                </button>
                <input ref={fileRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={handleRoomUpload} />
              </div>
            ) : (
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '20px', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                  <div style={{ display: 'flex', gap: '24px', flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <label style={{ fontSize: '13px', fontWeight: '700', color: '#555' }}>Scale</label>
                      <input type="range" min="100" max="650" value={productSize} onChange={e => setProductSize(Number(e.target.value))} style={{ accentColor: '#111' }} />
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <label style={{ fontSize: '13px', fontWeight: '700', color: '#555' }}>Opacity</label>
                      <input type="range" min="20" max="100" value={opacity} onChange={e => setOpacity(Number(e.target.value))} style={{ accentColor: '#111' }} />
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '12px' }}>
                    <button onClick={() => setRoomImage(null)} style={{ padding: '10px 20px', background: '#F5F5F5', border: 'none', borderRadius: '10px', cursor: 'pointer', fontWeight: '600' }}>Switch Scene</button>
                    <button onClick={saveImage} style={{ padding: '10px 20px', background: '#111', color: '#fff', border: 'none', borderRadius: '10px', cursor: 'pointer', fontWeight: '600' }}>Save Composition</button>
                  </div>
                </div>

                <div
                  ref={canvasRef}
                  onMouseMove={onMouseMove} onMouseUp={onMouseUp} onMouseLeave={onMouseUp}
                  onTouchMove={onMouseMove} onTouchEnd={onMouseUp}
                  style={{ position: 'relative', width: '100%', height: '580px', borderRadius: '24px', overflow: 'hidden', cursor: isDragging ? 'grabbing' : 'crosshair' }}
                >
                  <img src={roomImage} alt="Room" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  <img
                    src={selected.previewImg} alt={selected.name}
                    onMouseDown={onMouseDown} onTouchStart={onMouseDown}
                    draggable={false}
                    style={{
                      position: 'absolute', left: productPos.x, top: productPos.y,
                      width: productSize, height: productSize, objectFit: 'contain',
                      opacity: opacity / 100, filter: 'drop-shadow(0 20px 45px rgba(0,0,0,0.45))',
                      touchAction: 'none', userSelect: 'none',
                    }}
                  />
                </div>

                <div style={{ marginTop: '20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '20px 24px', background: '#F9F9F9', borderRadius: '16px', flexWrap: 'wrap', gap: '16px' }}>
                  <div>
                    <p style={{ fontWeight: '700', fontSize: '17px', margin: 0 }}>{selected.name}</p>
                    <p style={{ color: '#888', fontSize: '14px', margin: '4px 0 0' }}>{selected.price} • {selected.category}</p>
                  </div>
                  <ActionButtons />
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── INTERACTIVE 3D VIEW ── */}
        {mode === 'viewer' && (
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(340px, 1.3fr) 1fr', gap: '60px', alignItems: 'center' }}>
            {selected.has3DModel ? (
              <ARViewer modelSrc={selected.modelSrc} poster={selected.previewImg} alt={selected.name} />
            ) : (
              <div style={{ width: '100%', height: '480px', background: '#F7F7F7', borderRadius: '24px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '24px', position: 'relative' }}>
                <img src={selected.previewImg} alt={selected.name} style={{ maxHeight: '280px', objectFit: 'contain', filter: 'drop-shadow(0 15px 25px rgba(0,0,0,0.15))' }} />
                <button
                  onClick={() => { setMode('camera'); startCamera(); }}
                  style={{ marginTop: '24px', padding: '14px 28px', background: 'linear-gradient(135deg, #7c3aed, #4f46e5)', color: '#fff', border: 'none', borderRadius: '40px', fontWeight: '700', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px', boxShadow: '0 8px 20px rgba(124,58,237,0.25)' }}
                >
                  📷 Launch Live Camera AR
                </button>
              </div>
            )}

            <section style={{ padding: '20px 0' }}>
              <span style={{ fontSize: '13px', fontWeight: '700', textTransform: 'uppercase', color: '#B0B0B0', letterSpacing: '2px' }}>{selected.category}</span>
              <h2 style={{ fontSize: '38px', fontWeight: '800', margin: '14px 0', letterSpacing: '-0.5px' }}>{selected.name}</h2>
              <p style={{ fontSize: '28px', fontWeight: '600', marginBottom: '20px' }}>{selected.price}</p>
              <p style={{ color: '#555', fontSize: '16px', lineHeight: '1.7', marginBottom: '32px', maxWidth: '500px' }}>{selected.description}</p>
              <ActionButtons />
            </section>
          </div>
        )}

      </main>
    </div>
  );
}
