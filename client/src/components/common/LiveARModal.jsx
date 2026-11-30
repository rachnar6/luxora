import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Camera, X, RefreshCw, Download, ShoppingBag, ZoomIn, Eye, Check } from 'lucide-react';
import { useCart } from '../../contexts/CartContext';
import { useAuth } from '../../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';

const formatCurrency = (value) => {
  if (typeof value !== 'number' || isNaN(value)) return '₹0';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(value);
};

export default function LiveARModal({ product, isOpen, onClose }) {
  const { user } = useAuth();
  const { addItem } = useCart();
  const navigate = useNavigate();

  const [stream, setStream] = useState(null);
  const [cameraError, setCameraError] = useState(null);
  const [facingMode, setFacingMode] = useState('environment'); // default back camera
  const [productPos, setProductPos] = useState({ x: 100, y: 120 });
  const [productSize, setProductSize] = useState(240);
  const [opacity, setOpacity] = useState(90);
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [addedToCart, setAddedToCart] = useState(false);
  const [adding, setAdding] = useState(false);

  const videoRef = useRef(null);
  const containerRef = useRef(null);

  // ── Start / Stop Camera ──────────────────────────────────────────────────
  const startCamera = useCallback(async (facing = facingMode) => {
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
      setStream(null);
    }
    setCameraError(null);
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: facing,
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });
      setStream(mediaStream);
    } catch (err) {
      if (err.name === 'NotAllowedError') {
        setCameraError('Camera permission denied. Please allow camera access in your browser settings.');
      } else if (err.name === 'NotFoundError') {
        setCameraError('No camera found on this device.');
      } else {
        setCameraError(`Camera error: ${err.message}`);
      }
    }
  }, [stream, facingMode]);

  const stopCamera = useCallback(() => {
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
    }
    setStream(null);
    setCameraError(null);
  }, [stream]);

  // Connect video element when stream is ready
  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
    }
  }, [stream]);

  // Start when modal opens, stop on close
  useEffect(() => {
    if (isOpen) {
      startCamera();
      // Center product initially
      setProductPos({ x: 80, y: 100 });
      setAddedToCart(false);
    } else {
      stopCamera();
    }
    return () => {
      stopCamera();
    };
  }, [isOpen]); // eslint-disable-line

  const toggleCamera = () => {
    const next = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(next);
    startCamera(next);
  };

  // ── Dragging logic (Mouse & Touch) ───────────────────────────────────────
  const handleStart = (e) => {
    e.preventDefault();
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const cx = e.touches ? e.touches[0].clientX : e.clientX;
    const cy = e.touches ? e.touches[0].clientY : e.clientY;
    setIsDragging(true);
    setDragOffset({
      x: cx - rect.left - productPos.x,
      y: cy - rect.top - productPos.y,
    });
  };

  const handleMove = (e) => {
    if (!isDragging || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const cx = e.touches ? e.touches[0].clientX : e.clientX;
    const cy = e.touches ? e.touches[0].clientY : e.clientY;
    setProductPos({
      x: cx - rect.left - dragOffset.x,
      y: cy - rect.top - dragOffset.y,
    });
  };

  const handleEnd = () => setIsDragging(false);

  // ── Capture snapshot ────────────────────────────────────────────────────
  const capturePhoto = () => {
    const video = videoRef.current;
    if (!video || !containerRef.current || !product) return;

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext('2d');

    if (facingMode === 'user') {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    if (facingMode === 'user') ctx.setTransform(1, 0, 0, 1, 0, 0);

    const rect = containerRef.current.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      ctx.globalAlpha = opacity / 100;
      ctx.drawImage(
        img,
        productPos.x * scaleX,
        productPos.y * scaleY,
        productSize * scaleX,
        productSize * scaleY
      );
      const link = document.createElement('a');
      link.download = `luxora-ar-${product.name.replace(/[^a-zA-Z0-9]/g, '-')}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    };
    img.src = product.image;
  };

  // ── Add to Cart directly from AR ─────────────────────────────────────────
  const handleAddToCart = async () => {
    if (!user) {
      onClose();
      navigate('/login');
      return;
    }
    setAdding(true);
    try {
      await addItem(product._id, 1);
      setAddedToCart(true);
      setTimeout(() => setAddedToCart(false), 2500);
    } catch (err) {
      console.error('AR Add to Cart failed:', err);
    } finally {
      setAdding(false);
    }
  };

  if (!isOpen || !product) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-4xl bg-gray-900 text-white rounded-2xl sm:rounded-3xl shadow-2xl overflow-hidden border border-gray-700 flex flex-col max-h-[95vh]">
        
        {/* Top Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3 bg-gray-800/90 border-b border-gray-700 z-20">
          <div className="flex items-center gap-2">
            <span className="p-2 bg-gradient-to-tr from-purple-500 to-indigo-500 rounded-lg text-white">
              <Camera size={20} />
            </span>
            <div>
              <h3 className="font-bold text-sm sm:text-base text-gray-100 flex items-center gap-2">
                Live Space AR: <span className="text-purple-400 truncate max-w-[200px] sm:max-w-md">{product.name}</span>
              </h3>
              <p className="text-xs text-gray-400">Position and visualize product live in your environment</p>
            </div>
          </div>
          
          <button
            onClick={onClose}
            className="p-2 rounded-full hover:bg-gray-700 text-gray-300 hover:text-white transition-colors"
            title="Close AR"
          >
            <X size={22} />
          </button>
        </div>

        {/* Camera View Area */}
        <div
          ref={containerRef}
          onMouseMove={handleMove}
          onMouseUp={handleEnd}
          onMouseLeave={handleEnd}
          onTouchMove={handleMove}
          onTouchEnd={handleEnd}
          className="relative w-full flex-grow bg-black overflow-hidden flex items-center justify-center min-h-[380px] sm:min-h-[500px]"
          style={{ cursor: isDragging ? 'grabbing' : 'default' }}
        >
          {/* Live Video Feed */}
          {stream && (
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover"
              style={{
                transform: facingMode === 'user' ? 'scaleX(-1)' : 'none',
              }}
            />
          )}

          {/* Camera Error Message */}
          {cameraError && (
            <div className="p-6 text-center max-w-md bg-gray-800/90 rounded-2xl border border-red-500/40 m-4">
              <div className="text-4xl mb-3">🚫</div>
              <h4 className="text-lg font-bold text-red-400 mb-1">Camera Unavailable</h4>
              <p className="text-sm text-gray-300 mb-4">{cameraError}</p>
              <button
                onClick={() => startCamera()}
                className="px-5 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg text-sm font-semibold transition"
              >
                Try Again
              </button>
            </div>
          )}

          {/* Loading prompt if no stream yet and no error */}
          {!stream && !cameraError && (
            <div className="text-center p-6 text-gray-400">
              <div className="animate-spin text-purple-400 mb-3 inline-block">
                <RefreshCw size={32} />
              </div>
              <p className="text-sm">Starting camera feed...</p>
            </div>
          )}

          {/* Draggable Product Overlay */}
          {stream && (
            <img
              src={product.image}
              alt={product.name}
              onMouseDown={handleStart}
              onTouchStart={handleStart}
              draggable={false}
              style={{
                position: 'absolute',
                left: productPos.x,
                top: productPos.y,
                width: productSize,
                height: productSize,
                objectFit: 'contain',
                opacity: opacity / 100,
                filter: 'drop-shadow(0 18px 30px rgba(0,0,0,0.65))',
                cursor: isDragging ? 'grabbing' : 'grab',
                touchAction: 'none',
                userSelect: 'none',
              }}
            />
          )}

          {/* Floating Live Badge */}
          {stream && (
            <div className="absolute top-3 left-3 bg-black/60 backdrop-blur-md px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-2 border border-white/10">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping inline-block" />
              <span>LIVE AR CAMERA</span>
            </div>
          )}

          {/* Floating Instructions */}
          {stream && (
            <div className="absolute bottom-3 left-1/2 -translate-x-1/2 bg-black/70 backdrop-blur-md text-gray-200 px-4 py-1.5 rounded-full text-xs font-medium border border-white/10 pointer-events-none whitespace-nowrap shadow-lg">
              👆 Drag to position • Sliders to resize & blend
            </div>
          )}
        </div>

        {/* Bottom Controls Bar */}
        <div className="p-3 sm:p-4 bg-gray-800 border-t border-gray-700 flex flex-wrap items-center justify-between gap-3 z-20">
          
          {/* Sliders */}
          <div className="flex items-center gap-4 flex-wrap">
            <div className="flex items-center gap-2 bg-gray-900/60 px-3 py-1.5 rounded-lg border border-gray-700 text-xs">
              <ZoomIn size={14} className="text-purple-400" />
              <span className="font-semibold text-gray-300">Size</span>
              <input
                type="range"
                min="100"
                max="450"
                value={productSize}
                onChange={(e) => setProductSize(Number(e.target.value))}
                className="w-20 sm:w-28 accent-purple-500 cursor-pointer"
              />
            </div>

            <div className="flex items-center gap-2 bg-gray-900/60 px-3 py-1.5 rounded-lg border border-gray-700 text-xs">
              <Eye size={14} className="text-purple-400" />
              <span className="font-semibold text-gray-300">Opacity</span>
              <input
                type="range"
                min="30"
                max="100"
                value={opacity}
                onChange={(e) => setOpacity(Number(e.target.value))}
                className="w-20 sm:w-28 accent-purple-500 cursor-pointer"
              />
            </div>

            <button
              onClick={toggleCamera}
              className="p-2 bg-gray-700 hover:bg-gray-600 rounded-lg text-gray-200 text-xs font-semibold flex items-center gap-1.5 transition"
              title="Flip Front / Back Camera"
            >
              <RefreshCw size={15} />
              <span className="hidden sm:inline">Flip Camera</span>
            </button>
          </div>

          {/* Action buttons (Capture & Add to Cart) */}
          <div className="flex items-center gap-2 ml-auto">
            {stream && (
              <button
                onClick={capturePhoto}
                className="px-3.5 py-2 bg-gray-700 hover:bg-gray-600 text-gray-100 rounded-lg text-xs sm:text-sm font-semibold flex items-center gap-1.5 transition"
              >
                <Download size={15} />
                <span>Snap Photo</span>
              </button>
            )}

            <button
              onClick={handleAddToCart}
              disabled={adding}
              className="px-4 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white rounded-lg text-xs sm:text-sm font-bold flex items-center gap-2 shadow-md transition disabled:opacity-50"
            >
              {addedToCart ? (
                <>
                  <Check size={16} className="text-emerald-300" />
                  <span>Added!</span>
                </>
              ) : (
                <>
                  <ShoppingBag size={16} />
                  <span>Buy · {formatCurrency(product.price)}</span>
                </>
              )}
            </button>
          </div>

        </div>

      </div>
    </div>
  );
}
