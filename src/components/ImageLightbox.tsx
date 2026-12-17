"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { MagnifyingGlassMinus, MagnifyingGlassPlus, X } from "@phosphor-icons/react";

interface ImageLightboxProps {
  open: boolean;
  src: string;
  alt: string;
  width: number;
  height: number;
  title: string;
  subtitle: string;
  onClose: () => void;
}

interface Point {
  x: number;
  y: number;
}

const MIN_SCALE = 1;
const MAX_SCALE = 3.5;

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function distanceBetween(a: Point, b: Point) {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

export default function ImageLightbox({
  open,
  src,
  alt,
  width,
  height,
  title,
  subtitle,
  onClose,
}: ImageLightboxProps) {
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState<Point>({ x: 0, y: 0 });
  const [isInteracting, setIsInteracting] = useState(false);

  const pointersRef = useRef<Map<number, Point>>(new Map());
  const pinchStartDistRef = useRef<number | null>(null);
  const pinchStartScaleRef = useRef<number>(1);
  const dragStartRef = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  const resetView = useCallback(() => {
    setScale(1);
    setOffset({ x: 0, y: 0 });
  }, []);

  useEffect(() => {
    if (!open) return;
    resetView();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeBtnRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown, true);
    };
  }, [open, onClose, resetView]);

  const handleZoomStep = useCallback((delta: number) => {
    setScale((prev) => {
      const next = clamp(Number((prev + delta).toFixed(2)), MIN_SCALE, MAX_SCALE);
      if (next <= 1.02) {
        setOffset({ x: 0, y: 0 });
        return 1;
      }
      return next;
    });
  }, []);

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    setIsInteracting(true);

    if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      pinchStartDistRef.current = distanceBetween(pts[0], pts[1]);
      pinchStartScaleRef.current = scale;
      dragStartRef.current = null;
    } else if (pointersRef.current.size === 1 && scale > 1) {
      dragStartRef.current = {
        x: event.clientX,
        y: event.clientY,
        ox: offset.x,
        oy: offset.y,
      };
    }
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!pointersRef.current.has(event.pointerId)) return;
    pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });

    if (pointersRef.current.size === 2 && pinchStartDistRef.current) {
      const pts = Array.from(pointersRef.current.values());
      const dist = distanceBetween(pts[0], pts[1]);
      const ratio = dist / Math.max(1, pinchStartDistRef.current);
      const nextScale = clamp(pinchStartScaleRef.current * ratio, MIN_SCALE, MAX_SCALE);
      setScale(nextScale);
      if (nextScale <= 1.02) {
        setOffset({ x: 0, y: 0 });
      }
    } else if (pointersRef.current.size === 1 && dragStartRef.current && scale > 1) {
      const dx = event.clientX - dragStartRef.current.x;
      const dy = event.clientY - dragStartRef.current.y;
      const maxPanX = ((scale - 1) * window.innerWidth) / 2;
      const maxPanY = ((scale - 1) * window.innerHeight) / 2;
      setOffset({
        x: clamp(dragStartRef.current.ox + dx, -maxPanX, maxPanX),
        y: clamp(dragStartRef.current.oy + dy, -maxPanY, maxPanY),
      });
    }
  };

  const handlePointerEnd = (event: React.PointerEvent<HTMLDivElement>) => {
    pointersRef.current.delete(event.pointerId);
    if (pointersRef.current.size < 2) {
      pinchStartDistRef.current = null;
    }
    if (pointersRef.current.size === 0) {
      dragStartRef.current = null;
      setIsInteracting(false);
    }
  };

  const handleDoubleClick = () => {
    if (scale > 1.05) {
      resetView();
    } else {
      setScale(2.1);
    }
  };

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${title} full view`}
      data-testid="living-room-lightbox"
      className="fixed inset-0 z-50 flex flex-col bg-[#121211]/96 backdrop-blur-md"
    >
      {/* Top viewer bar with obvious Close button */}
      <div className="flex shrink-0 items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex min-w-0 flex-col">
          <span className="title-4 text-white">{title}</span>
          <span className="caption-5 truncate text-white/60">{subtitle}</span>
        </div>

        <button
          ref={closeBtnRef}
          type="button"
          onClick={onClose}
          data-testid="lightbox-close"
          aria-label="Close full image viewer"
          className="button-sm motion-ui inline-flex shrink-0 items-center gap-2 rounded-lg border border-white/20 bg-[#272727] px-3 py-2 text-white hover:bg-[#313131] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C89F72]"
        >
          <X size={16} weight="regular" aria-hidden="true" />
          <span>Close</span>
        </button>
      </div>

      {/* Interactive fitted image surface with pinch-to-zoom & pan */}
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        onDoubleClick={handleDoubleClick}
        className="relative flex flex-1 touch-none items-center justify-center overflow-hidden px-3 py-2 sm:px-6"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={alt}
          width={width}
          height={height}
          draggable={false}
          data-testid="lightbox-image"
          style={{
            transform: `translate3d(${offset.x.toFixed(1)}px, ${offset.y.toFixed(1)}px, 0) scale(${scale.toFixed(3)})`,
            transition: isInteracting
              ? "none"
              : "transform 280ms cubic-bezier(0.22, 1, 0.36, 1)",
          }}
          className="max-h-full max-w-full select-none object-contain"
        />
      </div>

      {/* Quiet bottom zoom controls */}
      <div className="flex shrink-0 items-center justify-center gap-2 px-4 py-3">
        <div className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-[#1F1F1F] p-1">
          <button
            type="button"
            onClick={() => handleZoomStep(-0.5)}
            disabled={scale <= 1}
            aria-label="Zoom out"
            className="button-xsm motion-ui inline-flex h-8 w-8 items-center justify-center rounded-lg text-white/85 hover:bg-[#272727] disabled:opacity-35 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C89F72]"
          >
            <MagnifyingGlassMinus size={16} weight="regular" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={resetView}
            className="caption-4 motion-ui min-w-[52px] rounded-lg px-2 py-1 text-center text-white/85 hover:bg-[#272727] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C89F72]"
          >
            {Math.round(scale * 100)}%
          </button>

          <button
            type="button"
            onClick={() => handleZoomStep(0.5)}
            disabled={scale >= MAX_SCALE}
            aria-label="Zoom in"
            className="button-xsm motion-ui inline-flex h-8 w-8 items-center justify-center rounded-lg text-white/85 hover:bg-[#272727] disabled:opacity-35 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C89F72]"
          >
            <MagnifyingGlassPlus size={16} weight="regular" aria-hidden="true" />
          </button>
        </div>

        <span className="caption-5 hidden text-white/55 sm:inline">
          Pinch or double click to zoom
        </span>
      </div>
    </div>
  );
}
