// Declare Leaflet types
declare global {
  interface Window {
    L: any;
    turf?: any;
  }
}

import React, { useState, useEffect, useRef } from 'react';
import { MapPin, Loader2, Check, AlertTriangle, Search, Navigation, Save, Ruler, RefreshCw } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { db } from '../services/dbService';
import { LandArea, Reminder, UserProfile } from '../types';

interface Location {
  lat: number;
  lng: number;
  name: string;
}

const LandMapping: React.FC = () => {
  const { t } = useLanguage();
  const [manualLocation, setManualLocation] = useState('');
  const [autoLocation, setAutoLocation] = useState<Location | null>(null);
  const [currentLocation, setCurrentLocation] = useState<Location | null>(null);
  const [loading, setLoading] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [mapLoaded, setMapLoaded] = useState(false);
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstance = useRef<any>(null);
  const polygonLayerRef = useRef<any>(null);
  const featureGroupRef = useRef<any>(null);
  const drawControlRef = useRef<any>(null);
  const [points, setPoints] = useState<{ lat: number; lng: number }[]>([]);
  const [areaName, setAreaName] = useState('');
  const [savedAreas, setSavedAreas] = useState<LandArea[]>([]);
  const [editMode, setEditMode] = useState(false);
  const [selectedAreaId, setSelectedAreaId] = useState<string | null>(null);
  const [color, setColor] = useState<string>('#2ecc71');
  const [notesInput, setNotesInput] = useState<string>('');
  const [notes, setNotes] = useState<string[]>([]);
  const [areaHectares, setAreaHectares] = useState<number>(0);
  const [perimeterKm, setPerimeterKm] = useState<number>(0);
  const weatherCacheRef = useRef<Map<string, { data: any; ts: number }>>(new Map());
  const weatherBadgeRef = useRef<any>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'success' | 'error'>('idle');

  useEffect(() => {
    // Load Leaflet CSS and JS dynamically
    const loadLeaflet = async () => {
      if (window.L) {
        setMapLoaded(true);
        return;
      }

      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
      document.head.appendChild(link);

      const script = document.createElement('script');
      script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
      script.onload = () => setMapLoaded(true);
      document.head.appendChild(script);
    };

    loadLeaflet();
  }, []);

  const loadLeafletDraw = async () => {
    if ((window as any).L?.Draw) return;
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = 'https://unpkg.com/leaflet-draw@1.0.4/dist/leaflet.draw.css';
    document.head.appendChild(link);
    await new Promise<void>((resolve) => {
      const script = document.createElement('script');
      script.src = 'https://unpkg.com/leaflet-draw@1.0.4/dist/leaflet.draw.js';
      script.onload = () => resolve();
      document.body.appendChild(script);
    });
  };

  const loadTurf = async () => {
    if (window.turf) return;
    await new Promise<void>((resolve) => {
      const script = document.createElement('script');
      script.src = 'https://cdn.jsdelivr.net/npm/@turf/turf@6.5.0/turf.min.js';
      script.onload = () => resolve();
      document.body.appendChild(script);
    });
  };

  useEffect(() => {
    if (mapLoaded && mapRef.current && currentLocation) {
      initializeMap();
    }
  }, [mapLoaded, currentLocation]);

  const initializeMap = () => {
    if (!mapRef.current || !window.L) return;

    // Clear existing map
    mapRef.current.innerHTML = '';

    const map = window.L.map(mapRef.current).setView([currentLocation!.lat, currentLocation!.lng], 15);
    mapInstance.current = map;

    window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap contributors'
    }).addTo(map);

    // Add marker for current location
    const marker = window.L.marker([currentLocation!.lat, currentLocation!.lng])
      .addTo(map)
      .bindPopup(`<b>${currentLocation!.name}</b><br/>Lat: ${currentLocation!.lat.toFixed(6)}<br/>Lng: ${currentLocation!.lng.toFixed(6)}`)
      .openPopup();

    // Add click handler to add more markers
    map.on('click', (e: any) => {
      if (!editMode || selectedAreaId) return;
      const { lat, lng } = e.latlng;
      const next = [...points, { lat, lng }];
      setPoints(next);
      if (polygonLayerRef.current) {
        polygonLayerRef.current.remove();
      }
      const latlngs = next.map(p => [p.lat, p.lng]);
      polygonLayerRef.current = window.L.polygon(latlngs, { color: color, fillColor: color, fillOpacity: 0.2 }).addTo(map);
      recomputeMetrics(next);
    });

    featureGroupRef.current = window.L.featureGroup().addTo(map);
  };

  const detectLocation = async () => {
    setLoading(true);
    setLocationError(null);

    if (!navigator.geolocation) {
      setLocationError('Geolocation is not supported by this browser');
      setLoading(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords;
        try {
          const response = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`
          );
          const data = await response.json();
          const locationName = data.display_name || `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;

          const location: Location = {
            lat: latitude,
            lng: longitude,
            name: locationName
          };

          setAutoLocation(location);
          setCurrentLocation(location);
        } catch (err) {
          console.warn('Could not fetch location name from coordinates');
          const location: Location = {
            lat: latitude,
            lng: longitude,
            name: `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`
          };
          setAutoLocation(location);
          setCurrentLocation(location);
        }
        setLoading(false);
      },
      (error) => {
        console.error('Geolocation error:', error);
        setLocationError('Unable to retrieve your location. Please check your browser settings.');
        setLoading(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const searchLocation = async () => {
    if (!manualLocation.trim()) return;

    setLoading(true);
    setLocationError(null);

    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(manualLocation)}&limit=1`
      );
      const data = await response.json();

      if (data && data.length > 0) {
        const location: Location = {
          lat: parseFloat(data[0].lat),
          lng: parseFloat(data[0].lon),
          name: data[0].display_name
        };
        setCurrentLocation(location);
      } else {
        setLocationError('Location not found. Please try a different search term.');
      }
    } catch (err) {
      setLocationError('Failed to search location. Please try again.');
    }
    setLoading(false);
  };

  useEffect(() => {
    const user = db.users.getSession() as UserProfile | null;
    if (!user) return;
    const loadAreas = async () => {
      try {
        const list = await db.landAreas.findAll(user.id);
        setSavedAreas(list);
      } catch {}
    };
    loadAreas();
  }, [mapLoaded]);

  useEffect(() => {
    if (!mapInstance.current) return;
    recomputeMetrics(points);
  }, [points]);

  const toRad = (v: number) => v * Math.PI / 180;
  const recomputeMetrics = async (pts: { lat: number; lng: number }[]) => {
    if (pts.length < 3) {
      setAreaHectares(0);
      setPerimeterKm(0);
      return;
    }
    await loadTurf();
    if (window.turf) {
      const coords = pts.map(p => [p.lng, p.lat]);
      const ring = coords[0][0] === coords[coords.length - 1][0] && coords[0][1] === coords[coords.length - 1][1] ? coords : [...coords, coords[0]];
      const polygon = window.turf.polygon([ring]);
      const areaSqM = window.turf.area(polygon);
      const line = window.turf.lineString(ring);
      const perimeterKmVal = window.turf.length(line, { units: 'kilometers' });
      setAreaHectares(areaSqM / 10000);
      setPerimeterKm(perimeterKmVal);
      return;
    }
    const lat0 = pts.reduce((a, b) => a + b.lat, 0) / pts.length;
    const R = 6371000;
    const xy = pts.map(p => {
      const x = toRad(p.lng) * R * Math.cos(toRad(lat0));
      const y = toRad(p.lat) * R;
      return { x, y };
    });
    let area = 0;
    let perim = 0;
    for (let i = 0; i < xy.length; i++) {
      const j = (i + 1) % xy.length;
      area += xy[i].x * xy[j].y - xy[j].x * xy[i].y;
      const dx = xy[j].x - xy[i].x;
      const dy = xy[j].y - xy[i].y;
      perim += Math.sqrt(dx * dx + dy * dy);
    }
    area = Math.abs(area) / 2;
    setAreaHectares(area / 10000);
    setPerimeterKm(perim / 1000);
  };

  const saveArea = async () => {
    const user = db.users.getSession() as UserProfile | null;
    if (!user || points.length < 3 || !areaName.trim()) return;
    const area: LandArea = {
      id: String(Date.now()),
      userId: user.id,
      name: areaName.trim(),
      points,
      createdAt: Date.now(),
      color,
      notes,
      areaSqM: Math.round(areaHectares * 10000),
      perimeterM: Math.round(perimeterKm * 1000),
      updatedAt: Date.now()
    };
    try {
      await db.landAreas.create(area);
      setAreaName('');
      setPoints([]);
      setNotes([]);
      setSelectedAreaId(null);
      setSaveStatus('success');
      if (polygonLayerRef.current) {
        polygonLayerRef.current.remove();
        polygonLayerRef.current = null;
      }
      const list = await db.landAreas.findAll(user.id);
      setSavedAreas(list);
    } catch {
      setSaveStatus('error');
    }
  };

  const showAreaOnMap = (area: LandArea) => {
    if (!mapInstance.current || !window.L) return;
    const map = mapInstance.current;
    const latlngs = area.points.map(p => [p.lat, p.lng]);
    if (polygonLayerRef.current) {
      polygonLayerRef.current.remove();
      polygonLayerRef.current = null;
    }
    polygonLayerRef.current = window.L.polygon(latlngs, { color: area.color || '#3498db', fillColor: area.color || '#3498db', fillOpacity: 0.2 }).addTo(map);
    const bounds = window.L.latLngBounds(latlngs);
    map.fitBounds(bounds, { padding: [20, 20] });
    setSelectedAreaId(area.id);
    setPoints(area.points);
    setAreaName(area.name);
    setColor(area.color || '#3498db');
    setNotes(area.notes || []);
    recomputeMetrics(area.points);
    fetchWeather(area);
  };

  const useAutoLocation = () => {
    if (autoLocation) {
      setCurrentLocation(autoLocation);
    }
  };

  const toggleEditMode = async (force?: boolean) => {
    const nextMode = force !== undefined ? force : !editMode;
    setEditMode(nextMode);
    if (!mapInstance.current) return;
    await loadLeafletDraw();
    const L = window.L;
    const map = mapInstance.current;
    if (drawControlRef.current) {
      map.removeControl(drawControlRef.current);
      drawControlRef.current = null;
    }
    map.off('draw:created');
    map.off('draw:edited');
    if (nextMode) {
      if (featureGroupRef.current) featureGroupRef.current.clearLayers();
      if (polygonLayerRef.current) {
        featureGroupRef.current.addLayer(polygonLayerRef.current);
      }
      drawControlRef.current = new L.Control.Draw({
        draw: { polygon: selectedAreaId ? false : true, polyline: false, marker: false, circle: false, rectangle: false },
        edit: { featureGroup: featureGroupRef.current, remove: false }
      });
      map.addControl(drawControlRef.current);
      map.on('draw:created', (e: any) => {
        const layer = e.layer;
        const latlngs = layer.getLatLngs()[0] || layer.getLatLngs();
        const pts = latlngs.map((ll: any) => ({ lat: ll.lat, lng: ll.lng }));
        setPoints(pts);
        if (polygonLayerRef.current) polygonLayerRef.current.remove();
        polygonLayerRef.current = layer;
        featureGroupRef.current.addLayer(layer);
        recomputeMetrics(pts);
      });
      map.on('draw:edited', () => {
        if (!polygonLayerRef.current) return;
        const latlngs = polygonLayerRef.current.getLatLngs()[0] || polygonLayerRef.current.getLatLngs();
        const pts = latlngs.map((ll: any) => ({ lat: ll.lat, lng: ll.lng }));
        setPoints(pts);
        recomputeMetrics(pts);
      });
    }
  };

  const saveEdits = async () => {
    const user = db.users.getSession() as UserProfile | null;
    if (!user || !selectedAreaId || points.length < 3) return;
    const existing = savedAreas.find(a => a.id === selectedAreaId);
    if (!existing) return;
    const updated: LandArea = {
      ...existing,
      name: areaName.trim() || existing.name,
      points,
      color,
      notes,
      areaSqM: Math.round(areaHectares * 10000),
      perimeterM: Math.round(perimeterKm * 1000),
      updatedAt: Date.now()
    };
    try {
      await db.landAreas.update(updated);
      const list = await db.landAreas.findAll(user.id);
      setSavedAreas(list);
    } catch {}
  };

  const colorPalette = ['#2ecc71', '#3498db', '#e67e22', '#9b59b6', '#e74c3c', '#16a085', '#f1c40f', '#34495e'];

  const exportGeoJSON = (area?: LandArea) => {
    const target = area ? area.points : points;
    if (!target || target.length < 3) return;
    const coords = target.map(p => [p.lng, p.lat]);
    const ring = [...coords, coords[0]];
    const feature = {
      type: 'Feature',
      properties: {
        name: area ? area.name : areaName || 'Plot',
        color: area ? area.color : color,
        notes: area ? area.notes : notes
      },
      geometry: {
        type: 'Polygon',
        coordinates: [ring]
      }
    };
    const blob = new Blob([JSON.stringify(feature)], { type: 'application/geo+json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${feature.properties.name}.geojson`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const importGeoJSON = async (file: File) => {
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      if (!data || data.type !== 'Feature' || !data.geometry || data.geometry.type !== 'Polygon') return;
      const ring = data.geometry.coordinates?.[0];
      if (!Array.isArray(ring) || ring.length < 4) return;
      const isClosed = ring[0] && ring[ring.length - 1] && ring[0][0] === ring[ring.length - 1][0] && ring[0][1] === ring[ring.length - 1][1];
      const normalized = isClosed ? ring.slice(0, -1) : ring;
      const pts = normalized.map((c: number[]) => ({ lat: c[1], lng: c[0] }));
      if (pts.length > 500) return;
      const user = db.users.getSession() as UserProfile | null;
      if (!user) return;
      const area: LandArea = {
        id: String(Date.now()),
        userId: user.id,
        name: data.properties?.name || 'Imported Plot',
        points: pts,
        color: data.properties?.color || color,
        notes: data.properties?.notes || [],
        createdAt: Date.now(),
        updatedAt: Date.now()
      };
      await db.landAreas.create(area);
      const list = await db.landAreas.findAll(user.id);
      setSavedAreas(list);
    } catch {}
  };

  const getCentroid = (pts: { lat: number; lng: number }[]) => {
    const lat = pts.reduce((a, b) => a + b.lat, 0) / pts.length;
    const lng = pts.reduce((a, b) => a + b.lng, 0) / pts.length;
    return { lat, lng };
  };

  const fetchWeather = async (area: LandArea) => {
    if (!navigator.onLine) return;
    const key = area.id;
    const now = Date.now();
    const cached = weatherCacheRef.current.get(key);
    if (cached && now - cached.ts < 10 * 60 * 1000) {
      renderWeatherBadge(area, cached.data);
      return;
    }
    setWeatherLoading(true);
    const c = getCentroid(area.points);
    try {
      const url = new URL('https://api.open-meteo.com/v1/forecast');
      url.searchParams.set('latitude', String(c.lat));
      url.searchParams.set('longitude', String(c.lng));
      url.searchParams.set('current', 'temperature_2m,precipitation,wind_speed_10m');
      url.searchParams.set('windspeed_unit', 'kmh');
      url.searchParams.set('temperature_unit', 'celsius');
      const res = await fetch(url.toString());
      const data = await res.json();
      weatherCacheRef.current.set(key, { data, ts: now });
      renderWeatherBadge(area, data);
      maybeCreateAlerts(area, data);
    } catch {}
    setWeatherLoading(false);
  };

  const renderWeatherBadge = (area: LandArea, data: any) => {
    if (!mapInstance.current || !window.L) return;
    const map = mapInstance.current;
    if (weatherBadgeRef.current) {
      weatherBadgeRef.current.remove();
      weatherBadgeRef.current = null;
    }
    const c = getCentroid(area.points);
    const current = data?.current || {};
    const temp = current?.temperature_2m;
    const rain = current?.precipitation;
    const wind = current?.wind_speed_10m;
    const html = `<div style="background: rgba(0,0,0,0.6); color: #fff; padding: 6px 8px; border-radius: 8px; font-size: 12px;">
      <div>🌡️ ${temp ?? '-'}°C</div>
      <div>🌧️ ${rain ?? '-'} mm/h</div>
      <div>💨 ${wind ?? '-'} km/h</div>
    </div>`;
    const icon = window.L.divIcon({ html, className: '', iconSize: [100, 40] });
    weatherBadgeRef.current = window.L.marker([c.lat, c.lng], { icon }).addTo(map);
  };

  const maybeCreateAlerts = async (area: LandArea, data: any) => {
    const current = data?.current || {};
    const rain = Number(current?.precipitation || 0);
    const wind = Number(current?.wind_speed_10m || 0);
    const user = db.users.getSession() as UserProfile | null;
    if (!user) return;
    const reminders: Reminder[] = [];
    if (rain > 10) {
      reminders.push({
        id: String(Date.now()),
        userId: user.id,
        title: `Rainfall alert for ${area.name}`,
        description: `Rainfall ${rain} mm/h may affect irrigation`,
        date: new Date().toISOString().slice(0, 10),
        category: 'irrigation',
        isCompleted: false,
        createdAt: Date.now()
      });
    }
    if (wind > 50) {
      reminders.push({
        id: String(Date.now() + 1),
        userId: user.id,
        title: `High wind alert for ${area.name}`,
        description: `Wind ${wind} km/h may impact field work`,
        date: new Date().toISOString().slice(0, 10),
        category: 'work',
        isCompleted: false,
        createdAt: Date.now()
      });
    }
    for (const r of reminders) {
      try { await db.reminders.create(r); } catch {}
    }
  };

  return (
    <div className="row g-4">
      {/* Controls Section */}
      <div className="col-lg-4 d-flex flex-column gap-4">
        <div className="card p-4 shadow-sm border-0">
          <h2 className="h5 font-bold text-dark mb-4 d-flex align-items-center gap-2">
            <MapPin className="text-success" />
            Land Location Mapping
          </h2>

          {/* Manual Location Input */}
          <div className="mb-3">
            <label className="form-label small fw-bold text-secondary mb-2">
              Enter Location Manually
            </label>
            <div className="d-flex gap-2">
              <input
                type="text"
                value={manualLocation}
                onChange={(e) => setManualLocation(e.target.value)}
                placeholder="e.g., Village Name, District"
                className="form-control"
                onKeyPress={(e) => e.key === 'Enter' && searchLocation()}
              />
              <button
                onClick={searchLocation}
                disabled={loading || !manualLocation.trim()}
                className="btn btn-outline-primary px-3"
              >
                <Search size={18} />
              </button>
            </div>
          </div>

          {/* Auto Detect Location */}
          <div className="mb-3">
            <button
              onClick={detectLocation}
              disabled={loading}
              className="btn btn-success w-100 py-3 shadow d-flex align-items-center justify-content-center gap-2"
            >
              {loading ? (
                <>
                  <Loader2 className="animate-spin" size={18} />
                  Detecting Location...
                </>
              ) : (
                <>
                  <Navigation size={18} />
                  Auto Detect Location
                </>
              )}
            </button>
          </div>

          {/* Auto Location Status */}
          {autoLocation && (
            <div className="mb-3">
              <div className="alert alert-success py-2 px-3">
                <div className="d-flex align-items-center gap-2">
                  <Check size={16} />
                  <small className="fw-bold">Auto-detected:</small>
                </div>
                <small className="d-block mt-1">{autoLocation.name}</small>
                <button
                  onClick={useAutoLocation}
                  className="btn btn-sm btn-outline-success mt-2 w-100"
                >
                  Use This Location
                </button>
              </div>
            </div>
          )}

          {/* Current Location Display */}
          {currentLocation && (
            <div className="mb-3">
              <div className="bg-light p-3 rounded-3 border">
                <div className="d-flex align-items-center gap-2 mb-2">
                  <MapPin size={16} className="text-primary" />
                  <small className="fw-bold text-secondary">Current Location:</small>
                </div>
                <p className="small mb-1 fw-bold">{currentLocation.name}</p>
                <small className="text-muted">
                  Lat: {currentLocation.lat.toFixed(6)}, Lng: {currentLocation.lng.toFixed(6)}
                </small>
              </div>
            </div>
          )}

          {/* Error Display */}
          {locationError && (
            <div className="alert alert-danger py-2 px-3">
              <div className="d-flex align-items-center gap-2">
                <AlertTriangle size={16} />
                <small>{locationError}</small>
              </div>
            </div>
          )}

          {/* Instructions */}
          <div className="mt-4">
            <h6 className="small fw-bold text-secondary mb-2">How to use:</h6>
            <ul className="small text-muted">
              <li>Enter a location manually or auto-detect your current position</li>
              <li>The map will show your location with a marker</li>
              <li>Click on the map to add land points in Edit mode</li>
              <li>Use Edit to adjust vertices; Save to persist changes</li>
            </ul>
          </div>
          <div className="mt-3">
            <label className="form-label small fw-bold text-secondary mb-2">Area Name</label>
            <input className="form-control mb-2" value={areaName} onChange={(e) => setAreaName(e.target.value)} placeholder="My Field Plot" />
            <div className="mb-2">
              <div className="small fw-bold text-secondary mb-1">Color</div>
              <div className="d-flex gap-2 flex-wrap">
                {colorPalette.map(c => (
                  <button key={c} type="button" onClick={() => setColor(c)} className="btn p-0" style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: c, border: color === c ? '2px solid #000' : '2px solid #fff' }} />
                ))}
              </div>
            </div>
            <div className="mb-2">
              <label className="form-label small fw-bold text-secondary mb-2">Notes</label>
              <div className="d-flex gap-2">
                <input className="form-control" value={notesInput} onChange={(e) => setNotesInput(e.target.value)} placeholder="Add a note" />
                <button type="button" className="btn btn-outline-secondary" onClick={() => { if (notesInput.trim()) { setNotes([...notes, notesInput.trim()]); setNotesInput(''); } }}>Add</button>
              </div>
              {notes.length > 0 && (
                <ul className="small mt-2">
                  {notes.map((n, i) => (<li key={i}>{n}</li>))}
                </ul>
              )}
            </div>
            <div className="d-flex justify-content-between align-items-center mb-2">
              <div className="small text-muted">Points: {points.length}</div>
              <button className="btn btn-primary btn-sm d-flex align-items-center gap-2" onClick={saveArea} disabled={points.length < 3 || !areaName.trim()}>
                <Save size={16} />
                Save Area
              </button>
            </div>
            {(!db.users.getSession() || points.length < 3 || !areaName.trim()) && (
              <div className="small text-muted">
                {(!db.users.getSession()) ? 'Login required to save area.' :
                 (points.length < 3) ? 'Add at least 3 points.' :
                 (!areaName.trim()) ? 'Enter an area name.' : ''}
              </div>
            )}
            <div className="d-flex gap-2 mb-2">
              <button className={`btn ${editMode ? 'btn-warning' : 'btn-outline-warning'} btn-sm`} onClick={() => toggleEditMode()} disabled={!mapLoaded || !currentLocation}>
                {editMode ? 'Editing On' : 'Edit Mode'}
              </button>
              <button className="btn btn-outline-secondary btn-sm" onClick={() => selectedAreaId && saveEdits()} disabled={!selectedAreaId || points.length < 3}>Save Edits</button>
            </div>
            <div className="d-flex gap-2 mb-2">
              <label className="btn btn-outline-secondary btn-sm">
                Import GeoJSON
                <input type="file" accept=".geojson,application/geo+json" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) importGeoJSON(f); e.currentTarget.value = ''; }} />
              </label>
              <button className="btn btn-outline-secondary btn-sm" onClick={() => exportGeoJSON(selectedAreaId ? savedAreas.find(a => a.id === selectedAreaId) || undefined : undefined)} disabled={points.length < 3 && !selectedAreaId}>Export GeoJSON</button>
            </div>
            <div className="card p-2 mt-2">
              <div className="d-flex align-items-center gap-2 mb-1">
                <Ruler size={16} />
                <span className="small fw-bold">Metrics</span>
              </div>
              <div className="small">Area: {areaHectares.toFixed(3)} ha</div>
              <div className="small">Perimeter: {perimeterKm.toFixed(3)} km</div>
            </div>
            <div className="d-flex gap-2 mt-2">
              <button className="btn btn-outline-info btn-sm d-flex align-items-center gap-2" onClick={() => { const a = selectedAreaId ? savedAreas.find(x => x.id === selectedAreaId) : null; if (a) fetchWeather(a); }} disabled={!selectedAreaId || weatherLoading}>
                {weatherLoading ? <Loader2 size={16} className="animate-spin" /> : <RefreshCw size={16} />}
                Refresh Weather
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Map Section */}
      <div className="col-lg-8">
        <div className="card border-0 shadow-sm">
          <div className="card-body p-0">
            {!mapLoaded ? (
              <div className="d-flex align-items-center justify-content-center" style={{ height: '500px' }}>
                <div className="text-center">
                  <Loader2 className="animate-spin text-success mb-2" size={32} />
                  <p className="text-muted">Loading map...</p>
                </div>
              </div>
            ) : !currentLocation ? (
              <div className="d-flex align-items-center justify-content-center" style={{ height: '500px' }}>
                <div className="text-center">
                  <MapPin className="text-muted mb-3" size={48} />
                  <h5 className="text-muted">No Location Selected</h5>
                  <p className="text-muted small">Enter a location manually or auto-detect to view the map</p>
                </div>
              </div>
            ) : (
              <div
                ref={mapRef}
                style={{ height: '500px', width: '100%' }}
                className="rounded-bottom"
              />
            )}
          </div>
        </div>
        <div className="mt-3">
          {saveStatus === 'success' && (
            <div className="alert alert-success py-2 px-3">Area saved successfully</div>
          )}
          {saveStatus === 'error' && (
            <div className="alert alert-danger py-2 px-3">Failed to save area. Please try again.</div>
          )}
        </div>
        <div className="card p-3 shadow-sm border-0 mt-3">
          <h6 className="fw-bold mb-2">Saved Areas</h6>
          {savedAreas.length === 0 ? (
            <div className="small text-muted">No saved areas</div>
          ) : (
            <ul className="list-group list-group-flush">
              {savedAreas.map(a => (
                <li key={a.id} className="list-group-item d-flex justify-content-between align-items-center">
                  <div className="d-flex align-items-center gap-2">
                    <span style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: a.color || '#3498db', display: 'inline-block' }} />
                    <div className="fw-bold">{a.name}</div>
                  </div>
                  <div className="d-flex gap-2 align-items-center">
                    <span className="small text-muted">{(a.areaSqM ? a.areaSqM / 10000 : 0).toFixed(2)} ha</span>
                    <button className="btn btn-outline-secondary btn-sm" onClick={() => showAreaOnMap(a)}>View</button>
                    <button className="btn btn-outline-warning btn-sm" onClick={() => { showAreaOnMap(a); toggleEditMode(true); }}>Edit</button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
};

export default LandMapping;
