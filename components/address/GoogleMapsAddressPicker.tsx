'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  MapPin,
  Navigation,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ExternalLink,
} from 'lucide-react';
import { CustomerAddress } from '@/services/api';

interface GoogleMapsAddressPickerProps {
  initialAddress?: Partial<CustomerAddress>;
  onAddressChange: (address: Partial<CustomerAddress>) => void;
  addressType?: 'shipping' | 'billing' | 'both';
  showAddressTypeSelector?: boolean;
  requireLocation?: boolean;
}

declare global {
  interface Window {
    google: any;
    initGoogleMapsScript?: () => void;
  }
}

export default function GoogleMapsAddressPicker({
  initialAddress,
  onAddressChange,
  addressType = 'shipping',
  showAddressTypeSelector = false,
  requireLocation = true,
}: GoogleMapsAddressPickerProps) {
  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || '';

  const [address, setAddress] = useState<Partial<CustomerAddress>>({
    name: initialAddress?.name || '',
    phone: initialAddress?.phone || '',
    house_flat: initialAddress?.house_flat || '',
    street_area: initialAddress?.street_area || '',
    landmark: initialAddress?.landmark || '',
    city: initialAddress?.city || 'Delhi',
    state: initialAddress?.state || 'Delhi',
    pincode: initialAddress?.pincode || '',
    country: initialAddress?.country || 'India',
    latitude: initialAddress?.latitude ?? null,
    longitude: initialAddress?.longitude ?? null,
    formatted_address: initialAddress?.formatted_address || '',
    address_type: initialAddress?.address_type || addressType,
    is_default: initialAddress?.is_default || false,
  });

  const [detectingLocation, setDetectingLocation] = useState(false);
  const [locationMessage, setLocationMessage] = useState<{
    text: string;
    type: 'info' | 'success' | 'warning';
  } | null>(null);
  const [googleMapsReady, setGoogleMapsReady] = useState(false);

  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<any>(null);
  const markerInstanceRef = useRef<any>(null);

  const onAddressChangeRef = useRef(onAddressChange);
  onAddressChangeRef.current = onAddressChange;
  const isFirstRenderRef = useRef(true);

  useEffect(() => {
    if (isFirstRenderRef.current) {
      isFirstRenderRef.current = false;
      return;
    }
    onAddressChangeRef.current(address);
  }, [address]);

  const updateAddress = (updates: Partial<CustomerAddress>) => {
    setAddress((prev) => ({ ...prev, ...updates }));
  };

  // Load Google Maps JS Script only if API key is provided
  useEffect(() => {
    if (!apiKey) return;

    if (window.google?.maps) {
      setGoogleMapsReady(true);
      return;
    }

    const scriptId = 'google-maps-js-script';
    let script = document.getElementById(scriptId) as HTMLScriptElement;

    if (!script) {
      script = document.createElement('script');
      script.id = scriptId;
      script.src = `https://maps.googleapis.com/maps/api/js?key=${apiKey}&libraries=places,geometry`;
      script.async = true;
      script.defer = true;
      script.onload = () => setGoogleMapsReady(true);
      document.head.appendChild(script);
    } else {
      script.addEventListener('load', () => setGoogleMapsReady(true));
    }
  }, [apiKey]);

  // Initialize interactive Google Map when ready
  useEffect(() => {
    if (!googleMapsReady || !window.google?.maps || !mapContainerRef.current) return;

    const defaultLat = address.latitude || 28.7041;
    const defaultLng = address.longitude || 77.1025;
    const center = new window.google.maps.LatLng(defaultLat, defaultLng);

    const map = new window.google.maps.Map(mapContainerRef.current, {
      center,
      zoom: address.latitude ? 16 : 12,
      mapTypeControl: false,
      streetViewControl: false,
      fullscreenControl: false,
    });
    mapInstanceRef.current = map;

    const marker = new window.google.maps.Marker({
      position: center,
      map,
      draggable: true,
      animation: window.google.maps.Animation.DROP,
      title: 'Delivery Location',
    });
    markerInstanceRef.current = marker;

    marker.addListener('dragend', (event: any) => {
      const lat = event.latLng.lat();
      const lng = event.latLng.lng();
      reverseGeocodeGoogle(lat, lng);
    });

    map.addListener('click', (event: any) => {
      const lat = event.latLng.lat();
      const lng = event.latLng.lng();
      marker.setPosition(event.latLng);
      reverseGeocodeGoogle(lat, lng);
    });
  }, [googleMapsReady]);

  const parseGooglePlace = (place: any, lat: number, lng: number) => {
    let houseNumber = '';
    let street = '';
    let sublocality = '';
    let city = '';
    let state = '';
    let pincode = '';
    let country = 'India';

    if (place.address_components) {
      for (const component of place.address_components) {
        const types = component.types;
        if (types.includes('street_number') || types.includes('premise') || types.includes('subpremise')) {
          houseNumber = component.long_name;
        } else if (types.includes('route') || types.includes('neighborhood')) {
          street = component.long_name;
        } else if (types.includes('sublocality') || types.includes('sublocality_level_1')) {
          sublocality = component.long_name;
        } else if (types.includes('locality')) {
          city = component.long_name;
        } else if (types.includes('administrative_area_level_1')) {
          state = component.long_name;
        } else if (types.includes('postal_code')) {
          pincode = component.long_name;
        } else if (types.includes('country')) {
          country = component.long_name;
        }
      }
    }

    const streetArea = [street, sublocality].filter(Boolean).join(', ') || place.formatted_address || '';

    updateAddress({
      house_flat: houseNumber || address.house_flat || '',
      street_area: streetArea || address.street_area,
      city: city || address.city || 'Delhi',
      state: state || address.state || 'Delhi',
      pincode: pincode || address.pincode,
      country: country || 'India',
      latitude: lat,
      longitude: lng,
      formatted_address: place.formatted_address || '',
    });

    setLocationMessage({
      text: 'Location pinned on map and address updated.',
      type: 'success',
    });
  };

  const reverseGeocodeGoogle = (lat: number, lng: number) => {
    if (!window.google?.maps?.Geocoder) {
      updateAddress({ latitude: lat, longitude: lng });
      return;
    }
    const geocoder = new window.google.maps.Geocoder();
    geocoder.geocode({ location: { lat, lng } }, (results: any[], status: string) => {
      if (status === 'OK' && results[0]) {
        parseGooglePlace(results[0], lat, lng);
      } else {
        updateAddress({ latitude: lat, longitude: lng });
      }
    });
  };

  const reverseGeocodeFallback = async (lat: number, lng: number) => {
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&addressdetails=1`
      );
      if (!res.ok) throw new Error('Geocoding request failed');
      const data = await res.json();
      const addr = data.address || {};

      const houseNumber = addr.house_number || addr.building || '';
      const street = addr.road || addr.suburb || addr.neighbourhood || '';
      const city = addr.city || addr.town || addr.village || addr.county || 'Delhi';
      const state = addr.state || 'Delhi';
      const pincode = addr.postcode || '';
      const country = addr.country || 'India';

      updateAddress({
        house_flat: houseNumber || address.house_flat,
        street_area: street || data.display_name?.split(',')[0] || address.street_area,
        city,
        state,
        pincode,
        country,
        latitude: lat,
        longitude: lng,
        formatted_address: data.display_name || '',
      });

      setLocationMessage({
        text: `Location pinned: ${city}, ${state}`,
        type: 'success',
      });
    } catch {
      updateAddress({ latitude: lat, longitude: lng });
      setLocationMessage({
        text: 'Location pinned. Please check your address details below.',
        type: 'info',
      });
    }
  };

  const handleDetectCurrentLocation = () => {
    if (!navigator.geolocation) {
      setLocationMessage({
        text: 'Location is not supported by your browser. Please try another device or browser.',
        type: 'warning',
      });
      return;
    }

    setDetectingLocation(true);
    setLocationMessage(null);

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setDetectingLocation(false);

        if (mapInstanceRef.current && markerInstanceRef.current && window.google?.maps) {
          const latLng = new window.google.maps.LatLng(lat, lng);
          mapInstanceRef.current.setCenter(latLng);
          mapInstanceRef.current.setZoom(16);
          markerInstanceRef.current.setPosition(latLng);
          reverseGeocodeGoogle(lat, lng);
        } else {
          await reverseGeocodeFallback(lat, lng);
        }
      },
      (err) => {
        setDetectingLocation(false);
        let msg = 'Unable to get your current location. Please allow location access and try again.';
        if (err.code === 1) {
          msg = 'Location permission denied. Please enable location access in your browser to continue.';
        } else if (err.code === 2) {
          msg = 'Location unavailable. Please turn on GPS and try again.';
        } else if (err.code === 3) {
          msg = 'Location request timed out. Please try again.';
        }
        setLocationMessage({ text: msg, type: 'warning' });
      },
      {
        enableHighAccuracy: true,
        timeout: 12000,
        maximumAge: 30000,
      }
    );
  };

  const hasCoordinates = address.latitude !== null && address.latitude !== undefined && address.longitude !== null && address.longitude !== undefined;
  const latNum = Number(address.latitude);
  const lngNum = Number(address.longitude);
  const delta = 0.004;
  const osmEmbedUrl = hasCoordinates
    ? `https://www.openstreetmap.org/export/embed.html?bbox=${lngNum - delta}%2C${latNum - delta}%2C${lngNum + delta}%2C${latNum + delta}&layer=mapnik&marker=${latNum}%2C${lngNum}`
    : '';

  return (
    <div className="space-y-4">
      {/* One-Click Mandatory Location Row + Map */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <MapPin className={`w-4 h-4 shrink-0 ${hasCoordinates ? 'text-emerald-600' : 'text-brand-600'}`} />
            <span className="text-xs font-bold text-navy-950">
              Delivery Location {requireLocation && <span className="text-red-500">*</span>}
            </span>
          </div>

          <button
            type="button"
            onClick={handleDetectCurrentLocation}
            disabled={detectingLocation}
            className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition shadow-sm shrink-0 disabled:opacity-60 ${
              hasCoordinates
                ? 'bg-gray-100 hover:bg-gray-200 text-navy-950'
                : 'bg-brand-600 hover:bg-brand-500 text-white'
            }`}
          >
            {detectingLocation ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Detecting...</span>
              </>
            ) : (
              <>
                <Navigation className="w-3.5 h-3.5" />
                <span>{hasCoordinates ? 'Update Location' : 'Use Current Location'}</span>
              </>
            )}
          </button>
        </div>

        {locationMessage && (
          <div
            className={`px-3 py-2 rounded-xl border text-[11px] font-medium flex items-center gap-2 ${
              locationMessage.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : locationMessage.type === 'warning'
                ? 'bg-amber-50 border-amber-200 text-amber-800'
                : 'bg-blue-50 border-blue-200 text-blue-800'
            }`}
          >
            {locationMessage.type === 'success' ? (
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-600" />
            ) : (
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>{locationMessage.text}</span>
          </div>
        )}

        {/* Map View */}
        {apiKey && googleMapsReady ? (
          <div className="relative w-full h-44 sm:h-52 rounded-2xl overflow-hidden border border-gray-200 bg-gray-100">
            <div ref={mapContainerRef} className="w-full h-full" />
            {hasCoordinates && (
              <div className="absolute bottom-2 left-2 bg-white/95 backdrop-blur-sm px-2.5 py-1 rounded-lg border border-gray-200 text-[10px] font-mono text-gray-700 shadow-sm flex items-center gap-1">
                <MapPin className="w-3 h-3 text-brand-600" />
                <span>
                  {latNum.toFixed(4)}, {lngNum.toFixed(4)}
                </span>
              </div>
            )}
          </div>
        ) : hasCoordinates ? (
          <div className="relative w-full h-44 sm:h-48 rounded-2xl overflow-hidden border border-gray-200 bg-gray-100">
            <iframe
              title="Pinned Delivery Location"
              src={osmEmbedUrl}
              className="w-full h-full border-0"
              loading="lazy"
            />
            <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between gap-2 pointer-events-none">
              <span className="bg-white/95 backdrop-blur-sm px-2.5 py-1 rounded-lg border border-gray-200 text-[10px] font-mono text-gray-700 shadow-sm flex items-center gap-1">
                <MapPin className="w-3 h-3 text-brand-600" />
                <span>
                  {latNum.toFixed(4)}, {lngNum.toFixed(4)}
                </span>
              </span>
              <a
                href={`https://www.google.com/maps?q=${latNum},${lngNum}`}
                target="_blank"
                rel="noreferrer"
                className="pointer-events-auto bg-white/95 backdrop-blur-sm px-2.5 py-1 rounded-lg border border-gray-200 text-[10px] font-bold text-brand-600 hover:underline shadow-sm inline-flex items-center gap-1"
              >
                <span>Open in Maps</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={handleDetectCurrentLocation}
            disabled={detectingLocation}
            className="w-full py-4 px-4 rounded-2xl border border-dashed border-gray-300 hover:border-brand-400 bg-gray-50/70 hover:bg-brand-50/30 transition flex items-center justify-center gap-2 text-xs font-semibold text-gray-600 hover:text-navy-950"
          >
            {detectingLocation ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-brand-600" />
                <span>Getting your location...</span>
              </>
            ) : (
              <>
                <Navigation className="w-4 h-4 text-brand-600" />
                <span>Tap to pin your current location on map</span>
              </>
            )}
          </button>
        )}
      </div>

      {/* Optimized Address Fields */}
      <div className="space-y-3 pt-1">
        {showAddressTypeSelector && (
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Address Label</label>
            <div className="flex gap-2">
              {(['shipping', 'billing', 'both'] as const).map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => updateAddress({ address_type: type })}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold capitalize transition border ${
                    address.address_type === type
                      ? 'bg-navy-950 text-white border-navy-950 shadow-sm'
                      : 'bg-gray-50 text-gray-600 border-gray-200 hover:border-gray-300'
                  }`}
                >
                  {type === 'both' ? 'Shipping & Billing' : type}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Full Name *</label>
            <input
              type="text"
              required
              value={address.name || ''}
              onChange={(e) => updateAddress({ name: e.target.value })}
              placeholder="Recipient Name"
              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 text-xs text-navy-950 focus:outline-none focus:ring-1 focus:ring-brand-500 font-medium"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Phone Number *</label>
            <input
              type="tel"
              required
              value={address.phone || ''}
              onChange={(e) => updateAddress({ phone: e.target.value })}
              placeholder="+91 9876543210"
              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 text-xs text-navy-950 focus:outline-none focus:ring-1 focus:ring-brand-500 font-medium"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">House / Flat / Block No.</label>
            <input
              type="text"
              value={address.house_flat || ''}
              onChange={(e) => updateAddress({ house_flat: e.target.value })}
              placeholder="e.g. Flat 302, Tower B"
              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 text-xs text-navy-950 focus:outline-none focus:ring-1 focus:ring-brand-500 font-medium"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Landmark (Optional)</label>
            <input
              type="text"
              value={address.landmark || ''}
              onChange={(e) => updateAddress({ landmark: e.target.value })}
              placeholder="e.g. Near DPS School"
              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 text-xs text-navy-950 focus:outline-none focus:ring-1 focus:ring-brand-500 font-medium"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-gray-700 mb-1">Street / Area / Colony *</label>
          <input
            type="text"
            required
            value={address.street_area || ''}
            onChange={(e) => updateAddress({ street_area: e.target.value })}
            placeholder="e.g. Pocket 4, Rohini Sector 15"
            className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 text-xs text-navy-950 focus:outline-none focus:ring-1 focus:ring-brand-500 font-medium"
          />
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">City *</label>
            <input
              type="text"
              required
              value={address.city || ''}
              onChange={(e) => updateAddress({ city: e.target.value })}
              placeholder="City"
              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 text-xs text-navy-950 focus:outline-none focus:ring-1 focus:ring-brand-500 font-medium"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">State *</label>
            <input
              type="text"
              required
              value={address.state || ''}
              onChange={(e) => updateAddress({ state: e.target.value })}
              placeholder="State"
              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 text-xs text-navy-950 focus:outline-none focus:ring-1 focus:ring-brand-500 font-medium"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">PIN Code *</label>
            <input
              type="text"
              required
              value={address.pincode || ''}
              onChange={(e) => updateAddress({ pincode: e.target.value })}
              placeholder="110085"
              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 text-xs text-navy-950 focus:outline-none focus:ring-1 focus:ring-brand-500 font-medium font-mono"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
