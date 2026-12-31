'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  getThumbnailUrl,
  markThumbnailFailed,
  hasThumbnailFailed,
} from '@/lib/imageOptimization';

interface ProgressiveImageProps {
  src: string;
  alt: string;
  /**
   * 'thumb' (default): renders ONLY the low-res thumbnail for product cards/grids/strips,
   *                    falling back cleanly to `src` if a thumbnail doesn't exist.
   * 'full':            shows the low-res thumbnail immediately (soft blur-up), then
   *                    loads and smoothly crossfades to the full-resolution `src`.
   */
  variant?: 'thumb' | 'full';
  /** Extra classes applied to the inner <img> element(s) */
  className?: string;
  /** Container classes (defaults to filling parent cleanly) */
  containerClassName?: string;
  /** Whether to load eagerly (e.g., above-the-fold PDP hero image) */
  priority?: boolean;
  /** Callback fired once the active image finishes loading */
  onLoad?: () => void;
  sizes?: string;
}

export default function ProgressiveImage({
  src,
  alt,
  variant = 'thumb',
  className = 'object-contain p-3',
  containerClassName = 'relative w-full h-full overflow-hidden',
  priority = false,
  onLoad,
}: ProgressiveImageProps) {
  const thumbCandidate = useMemo(() => getThumbnailUrl(src), [src]);
  const [thumbFailed, setThumbFailed] = useState(() =>
    hasThumbnailFailed(thumbCandidate)
  );
  const [thumbLoaded, setThumbLoaded] = useState(false);
  const [fullLoaded, setFullLoaded] = useState(false);
  const mainImgRef = useRef<HTMLImageElement>(null);
  const thumbPreviewRef = useRef<HTMLImageElement>(null);

  // Reset state whenever src changes, and immediately reveal if browser already cached it
  useEffect(() => {
    setThumbFailed(hasThumbnailFailed(getThumbnailUrl(src)));
    setThumbLoaded(false);
    setFullLoaded(false);

    if (variant === 'thumb') {
      if (mainImgRef.current?.complete && mainImgRef.current.naturalWidth > 0) {
        setThumbLoaded(true);
      }
    } else {
      if (thumbPreviewRef.current?.complete && thumbPreviewRef.current.naturalWidth > 0) {
        setThumbLoaded(true);
      }
      if (mainImgRef.current?.complete && mainImgRef.current.naturalWidth > 0) {
        setFullLoaded(true);
      }
    }
  }, [src, variant]);

  const effectiveThumb = !thumbFailed ? thumbCandidate : null;

  const handleThumbError = () => {
    if (thumbCandidate) {
      markThumbnailFailed(thumbCandidate);
    }
    setThumbFailed(true);
  };

  // Mode 1: Thumbnail-only (product cards, collection grids, mobile thumbnail strips)
  if (variant === 'thumb') {
    const activeSrc = effectiveThumb || src;
    return (
      <div className={containerClassName}>
        {!thumbLoaded && (
          <div className="absolute inset-0 bg-gradient-to-r from-gray-100 via-gray-200/60 to-gray-100 animate-pulse" />
        )}
        <img
          ref={mainImgRef}
          src={activeSrc}
          alt={alt}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          onLoad={() => {
            setThumbLoaded(true);
            onLoad?.();
          }}
          onError={() => {
            if (activeSrc === effectiveThumb) {
              handleThumbError();
            } else {
              setThumbLoaded(true);
            }
          }}
          className={`absolute inset-0 w-full h-full ${className} transition-opacity duration-300 ${
            thumbLoaded ? 'opacity-100' : 'opacity-0'
          }`}
        />
      </div>
    );
  }

  // Mode 2: Full-resolution progressive blur-up (product detail hero & gallery)
  return (
    <div className={containerClassName}>
      {/* Lightweight background shimmer only until either thumb or full image is ready */}
      {!thumbLoaded && !fullLoaded && (
        <div className="absolute inset-0 bg-gradient-to-r from-gray-100 via-gray-200/60 to-gray-100 animate-pulse" />
      )}

      {/* Low-res preview shown immediately while full image downloads */}
      {effectiveThumb && !fullLoaded && (
        <img
          ref={thumbPreviewRef}
          src={effectiveThumb}
          alt=""
          aria-hidden="true"
          loading="eager"
          decoding="async"
          onLoad={() => setThumbLoaded(true)}
          onError={handleThumbError}
          className={`absolute inset-0 w-full h-full ${className} transition-opacity duration-300 ${
            thumbLoaded ? 'opacity-100 scale-[1.01] blur-[1px]' : 'opacity-0'
          }`}
        />
      )}

      {/* Full-resolution image crossfades smoothly over the low-res preview */}
      <img
        ref={mainImgRef}
        src={src}
        alt={alt}
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
        fetchPriority={priority ? 'high' : 'auto'}
        onLoad={() => {
          setFullLoaded(true);
          onLoad?.();
        }}
        className={`absolute inset-0 w-full h-full ${className} transition-opacity duration-500 ${
          fullLoaded ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </div>
  );
}
