import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Crosshair, Search, MapPin } from 'lucide-react';

// Clean inline SVG marker so Vite builds never break Leaflet's default PNG icon paths
const createBlueMarkerIcon = () =>
  L.divIcon({
    className: 'cp-leaflet-pin',
    html: `<div style="width:28px;height:28px;border-radius:50% 50% 50% 0;background:#2563eb;border:3px solid #ffffff;transform:rotate(-45deg);box-shadow:0 4px 10px rgba(37,99,235,0.4);"></div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 28],
  });

const DEFAULT_CENTER = [22.666, 87.7429]; // Ghatal, Paschim Medinipur

export default function LocationMapPicker({
  latitude,
  longitude,
  onChange,
  editable = true,
  height = '280px',
  label = 'Selected Pharmacy Location',
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);

  const [searchText, setSearchText] = useState('');
  const [searching, setSearching] = useState(false);
  const [geoStatus, setGeoStatus] = useState('');

  const hasCoords =
    latitude !== null &&
    latitude !== undefined &&
    longitude !== null &&
    longitude !== undefined &&
    Number.isFinite(Number(latitude)) &&
    Number.isFinite(Number(longitude));

  const centerLat = hasCoords ? Number(latitude) : DEFAULT_CENTER[0];
  const centerLng = hasCoords ? Number(longitude) : DEFAULT_CENTER[1];

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return undefined;

    const map = L.map(containerRef.current, {
      center: [centerLat, centerLng],
      zoom: 14,
      scrollWheelZoom: editable,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const marker = L.marker([centerLat, centerLng], {
      draggable: editable,
      icon: createBlueMarkerIcon(),
    }).addTo(map);

    if (label) {
      marker.bindTooltip(label, { direction: 'top', offset: [0, -28] });
    }

    if (editable && onChange) {
      marker.on('dragend', () => {
        const pos = marker.getLatLng();
        onChange(Number(pos.lat.toFixed(6)), Number(pos.lng.toFixed(6)));
      });

      map.on('click', (e) => {
        const { lat, lng } = e.latlng;
        marker.setLatLng([lat, lng]);
        onChange(Number(lat.toFixed(6)), Number(lng.toFixed(6)));
      });
    }

    mapRef.current = map;
    markerRef.current = marker;

    // Ensure Leaflet tiles size cleanly when mounted inside a <dialog> modal
    const timer = setTimeout(() => {
      map.invalidateSize();
    }, 120);

    return () => {
      clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!mapRef.current || !markerRef.current || !hasCoords) return;
    const lat = Number(latitude);
    const lng = Number(longitude);
    markerRef.current.setLatLng([lat, lng]);
    mapRef.current.setView([lat, lng], mapRef.current.getZoom(), { animate: true });
  }, [latitude, longitude, hasCoords]);

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      setGeoStatus('Geolocation is not supported by your browser.');
      return;
    }
    setGeoStatus('Detecting current GPS location…');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        if (onChange) onChange(lat, lng);
        setGeoStatus(`Pinned to ${lat}, ${lng}`);
      },
      () => {
        setGeoStatus('Location permission denied. Click on the map to pin manually.');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleAddressSearch = async (e) => {
    e.preventDefault();
    if (!searchText.trim()) return;
    setSearching(true);
    setGeoStatus('');
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(
          searchText.trim()
        )}`
      );
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        const lat = Number(Number(data[0].lat).toFixed(6));
        const lng = Number(Number(data[0].lon).toFixed(6));
        if (onChange) onChange(lat, lng);
        setGeoStatus(`Moved pin to: ${data[0].display_name.slice(0, 72)}`);
      } else {
        setGeoStatus('Location not found. Try a nearby town or drag the pin directly.');
      }
    } catch {
      setGeoStatus('Unable to search address right now. Drag or click on the map directly.');
    } finally {
      setSearching(false);
    }
  };

  return (
    <div className="cp-map-widget">
      {editable && (
        <div className="cp-map-toolbar">
          <form onSubmit={handleAddressSearch} className="cp-map-search">
            <input
              type="text"
              placeholder="Search town, road, or pincode (e.g. Ghatal 721212)"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
            />
            <button type="submit" className="cp-btn cp-btn--secondary cp-btn--sm" disabled={searching}>
              <Search size={14} aria-hidden="true" />
              <span>{searching ? 'Finding…' : 'Find'}</span>
            </button>
          </form>
          <button
            type="button"
            className="cp-btn cp-btn--primary cp-btn--sm"
            onClick={handleUseMyLocation}
          >
            <Crosshair size={14} aria-hidden="true" />
            <span>Use my GPS</span>
          </button>
        </div>
      )}

      <div
        ref={containerRef}
        className="cp-map-canvas"
        style={{ height }}
        aria-label={label}
      />

      <div className="cp-map-footer">
        <span className="cp-mono" style={{ fontSize: '12px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
          <MapPin size={13} aria-hidden="true" />
          {hasCoords ? `${Number(latitude).toFixed(5)}, ${Number(longitude).toFixed(5)}` : 'Click map to set coordinates'}
        </span>
        {geoStatus && <span style={{ fontSize: '12px', color: 'var(--primary)' }}>{geoStatus}</span>}
      </div>
    </div>
  );
}
