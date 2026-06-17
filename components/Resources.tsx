import React, { useEffect, useRef, useState } from 'react';
import { MapPin, Loader2, Navigation, Store, Plus, Phone } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { db } from '../services/dbService';
import { ResourceItem, UserProfile } from '../types';

interface Location {
  lat: number;
  lng: number;
  name: string;
}

const Resources: React.FC = () => {
  const { t } = useLanguage();
  const [mapLoaded, setMapLoaded] = useState(false);
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstance = useRef<any>(null);
  const [currentLocation, setCurrentLocation] = useState<Location | null>(null);
  const [resources, setResources] = useState<ResourceItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [type, setType] = useState<'store' | 'resource'>('store');
  const [description, setDescription] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [selectedLatLng, setSelectedLatLng] = useState<{ lat: number; lng: number } | null>(null);
  const [radius, setRadius] = useState(20000);
  const [filterType, setFilterType] = useState<'all' | 'store' | 'resource'>('all');
  const clusterGroupRef = useRef<any>(null);
  const markersMapRef = useRef<Map<string, any>>(new Map());
  const [searchQuery, setSearchQuery] = useState('');
  const [myResources, setMyResources] = useState<ResourceItem[]>([]);
  const [manualLocation, setManualLocation] = useState('');

  useEffect(() => {
    const L = (window as any).L;
    const loadMarkerCluster = () =>
      new Promise<void>((resolve) => {
        const linkMC = document.createElement('link');
        linkMC.rel = 'stylesheet';
        linkMC.href = 'https://unpkg.com/leaflet.markercluster@1.5.3/dist/MarkerCluster.css';
        document.head.appendChild(linkMC);
        const linkMCD = document.createElement('link');
        linkMCD.rel = 'stylesheet';
        linkMCD.href = 'https://unpkg.com/leaflet.markercluster@1.5.3/dist/MarkerCluster.Default.css';
        document.head.appendChild(linkMCD);
        const scriptMC = document.createElement('script');
        scriptMC.src = 'https://unpkg.com/leaflet.markercluster@1.5.3/dist/leaflet.markercluster.js';
        scriptMC.onload = () => resolve();
        document.head.appendChild(scriptMC);
      });
    const init = async () => {
      if (!L) {
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
        document.head.appendChild(link);
        const scriptLeaflet = document.createElement('script');
        scriptLeaflet.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
        scriptLeaflet.onload = async () => {
          await loadMarkerCluster();
          setMapLoaded(true);
        };
        document.head.appendChild(scriptLeaflet);
      } else {
        const hasCluster = !!(L as any).MarkerClusterGroup || !!(L as any).markerClusterGroup;
        if (!hasCluster) {
          await loadMarkerCluster();
        }
        setMapLoaded(true);
      }
    };
    init();
  }, []);

  useEffect(() => {
    if (mapLoaded && mapRef.current && currentLocation) {
      initializeMap();
    }
  }, [mapLoaded, currentLocation]);

  const initializeMap = async () => {
    if (!mapRef.current || !(window as any).L || !currentLocation) return;
    mapRef.current.innerHTML = '';
    const L = (window as any).L;
    const map = L.map(mapRef.current).setView([currentLocation.lat, currentLocation.lng], 14);
    mapInstance.current = map;
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap contributors'
    }).addTo(map);
    map.on('click', (e: any) => {
      const { lat, lng } = e.latlng;
      setSelectedLatLng({ lat, lng });
      L.marker([lat, lng]).addTo(map)
        .bindPopup('Selected Location')
        .openPopup();
    });
    await refreshResources();
  };

  const detectLocation = async () => {
    setLoading(true);
    setError(null);
    if (!navigator.geolocation) {
      setError('Geolocation is not supported');
      setLoading(false);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords;
        try {
          const response = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`);
          const data = await response.json();
          const locationName = data.display_name || `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;
          setCurrentLocation({ lat: latitude, lng: longitude, name: locationName });
        } catch {
          setCurrentLocation({ lat: latitude, lng: longitude, name: `${latitude.toFixed(4)}, ${longitude.toFixed(4)}` });
        }
        setLoading(false);
      },
      () => {
        setError('Unable to retrieve location');
        setLoading(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  useEffect(() => {
    const user = db.users.getSession() as UserProfile | null;
    if (!user) return;
    const loadMine = async () => {
      try {
        const mine = await db.resources.findMine(user.id);
        setMyResources(mine);
      } catch {}
    };
    loadMine();
  }, []);

  const refreshResources = async () => {
    if (!currentLocation) return;
    try {
      const listAll = await db.resources.findNearby(currentLocation.lat, currentLocation.lng, radius);
      const filteredByType = filterType === 'all' ? listAll : listAll.filter(r => r.type === filterType);
      const q = searchQuery.trim().toLowerCase();
      const filtered = q
        ? filteredByType.filter(r =>
            (r.name?.toLowerCase().includes(q)) ||
            (r.address?.toLowerCase().includes(q)) ||
            (r.description?.toLowerCase().includes(q))
          )
        : filteredByType;
      const sorted = [...filtered].sort((a, b) => {
        const da = distanceKmFromCurrent(a);
        const db = distanceKmFromCurrent(b);
        return da - db;
      });
      setResources(sorted);
      renderMarkers(sorted);
    } catch (e: any) {
      setError(e.message || 'Failed to load resources');
    }
  };

  const searchLocation = async () => {
    const term = manualLocation.trim();
    if (!term) return;
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(term)}&limit=1`
      );
      const data = await response.json();
      if (data && data.length > 0) {
        const lat = parseFloat(data[0].lat);
        const lng = parseFloat(data[0].lon);
        const name = data[0].display_name;
        setCurrentLocation({ lat, lng, name });
      } else {
        setError('Location not found. Try a different search.');
      }
    } catch {
      setError('Failed to search location. Please try again.');
    }
    setLoading(false);
  };

  const renderMarkers = (items: ResourceItem[]) => {
    const L = (window as any).L;
    const map = mapInstance.current;
    if (!L || !map) return;
    if (clusterGroupRef.current) {
      clusterGroupRef.current.clearLayers();
    } else {
      clusterGroupRef.current = L.markerClusterGroup();
      clusterGroupRef.current.addTo(map);
    }
    markersMapRef.current.clear();
    // Current location marker
    if (currentLocation) {
      const me = L.circleMarker([currentLocation.lat, currentLocation.lng], { radius: 6, color: 'blue' }).addTo(map);
      me.bindPopup(`<b>Your Location</b><br/>${currentLocation.name}`);
    }
    items.forEach(item => {
      const [lng, lat] = item.location.coordinates;
      const label = `${item.name}`;
      const details = [
        item.type === 'store' ? 'Store' : 'Resource',
        item.description || '',
        item.phone ? `Phone: ${item.phone}` : '',
        item.address || ''
      ].filter(Boolean).join('<br/>');
      const m = L.marker([lat, lng]);
      m.bindPopup(`<b>${label}</b><br/>${details}`);
      clusterGroupRef.current.addLayer(m);
      markersMapRef.current.set(item.id, m);
    });
  };

  const focusResource = (r: ResourceItem) => {
    const map = mapInstance.current;
    const L = (window as any).L;
    if (!map || !L) return;
    const [lng, lat] = r.location.coordinates;
    map.setView([lat, lng], 16);
    const marker = markersMapRef.current.get(r.id);
    if (marker) marker.openPopup();
  };

  const distanceKmFromCurrent = (r: ResourceItem) => {
    if (!currentLocation) return Number.POSITIVE_INFINITY;
    const [lng, lat] = r.location.coordinates;
    return haversine(currentLocation.lat, currentLocation.lng, lat, lng);
  };

  const haversine = (lat1: number, lon1: number, lat2: number, lon2: number) => {
    const toRad = (v: number) => v * Math.PI / 180;
    const R = 6371; // km
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  };

  const submitResource = async () => {
    const user = db.users.getSession() as UserProfile | null;
    if (!user) return;
    const point = selectedLatLng || (currentLocation ? { lat: currentLocation.lat, lng: currentLocation.lng } : null);
    if (!point) {
      setError('Select a location on the map');
      return;
    }
    const resource: ResourceItem = {
      id: String(Date.now()),
      userId: user.id,
      name,
      type,
      description,
      phone,
      address,
      location: { type: 'Point', coordinates: [point.lng, point.lat] },
      createdAt: Date.now()
    };
    setLoading(true);
    try {
      await db.resources.create(resource);
      setName('');
      setDescription('');
      setPhone('');
      setAddress('');
      setSelectedLatLng(null);
      await refreshResources();
      const mine = await db.resources.findMine(user.id);
      setMyResources(mine);
    } catch (e: any) {
      setError(e.message || 'Failed to create resource');
    }
    setLoading(false);
  };

  return (
    <div className="row g-4">
      <div className="col-lg-4 d-flex flex-column gap-4">
        <div className="card p-4 shadow-sm border-0">
          <h2 className="h5 font-bold text-dark mb-3 d-flex align-items-center gap-2">
            <Store className="text-success" />
            Farmer Resources
          </h2>
          <div className="mb-3">
            <button
              onClick={detectLocation}
              disabled={loading}
              className="btn btn-success w-100 py-2 d-flex align-items-center justify-content-center gap-2"
            >
              {loading ? <Loader2 className="animate-spin" size={18} /> : <Navigation size={18} />}
              Detect My Location
            </button>
          </div>
          <div className="mb-3">
            <label className="form-label small fw-bold">Radius (km)</label>
            <input
              type="range"
              min={1}
              max={50}
              value={Math.round(radius / 1000)}
              onChange={(e) => setRadius(Number(e.target.value) * 1000)}
              className="form-range"
            />
            <div className="small text-muted">{Math.round(radius / 1000)} km</div>
            <button className="btn btn-outline-secondary w-100 mt-2" onClick={refreshResources} disabled={!currentLocation}>Refresh Nearby</button>
          </div>
          <div className="mb-3">
            <label className="form-label small fw-bold">Search Location</label>
            <div className="d-flex gap-2">
              <input
                className="form-control"
                value={manualLocation}
                onChange={(e) => setManualLocation(e.target.value)}
                placeholder="Village, town, district"
                onKeyDown={(e) => e.key === 'Enter' && searchLocation()}
              />
              <button className="btn btn-outline-primary" onClick={searchLocation} disabled={loading || !manualLocation.trim()}>
                Search
              </button>
            </div>
            <div className="small text-muted mt-1">Move map to a typed place</div>
          </div>
          <div className="mb-3">
            <label className="form-label small fw-bold">Filter</label>
            <select className="form-select" value={filterType} onChange={(e) => setFilterType(e.target.value as any)}>
              <option value="all">All</option>
              <option value="store">Stores</option>
              <option value="resource">Resources</option>
            </select>
          </div>
          <div className="mb-3">
            <label className="form-label small fw-bold">Search</label>
            <input className="form-control" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Search by name" />
          </div>
          <div className="mb-3">
            <label className="form-label small fw-bold">Name</label>
            <input className="form-control" value={name} onChange={(e) => setName(e.target.value)} placeholder="Store or resource name" />
          </div>
          <div className="mb-3">
            <label className="form-label small fw-bold">Type</label>
            <select className="form-select" value={type} onChange={(e) => setType(e.target.value as any)}>
              <option value="store">Store</option>
              <option value="resource">Resource</option>
            </select>
          </div>
          <div className="mb-3">
            <label className="form-label small fw-bold">Description</label>
            <textarea className="form-control" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Details about the store or resource" />
          </div>
          <div className="mb-3">
            <label className="form-label small fw-bold">Phone</label>
            <div className="input-group">
              <span className="input-group-text"><Phone size={16} /></span>
              <input className="form-control" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Contact number" />
            </div>
          </div>
          <div className="mb-3">
            <label className="form-label small fw-bold">Address</label>
            <input className="form-control" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Address or area name" />
          </div>
          <div className="mb-3">
            <label className="form-label small fw-bold">Location</label>
            <div className="small text-muted mb-2">Click on the map to select location</div>
            {selectedLatLng ? (
              <div className="small">
                Lat: {selectedLatLng.lat.toFixed(6)}, Lng: {selectedLatLng.lng.toFixed(6)}
              </div>
            ) : (
              <div className="small text-muted">No location selected</div>
            )}
          </div>
          <button
            onClick={submitResource}
            disabled={loading || !name}
            className="btn btn-primary w-100 py-2 d-flex align-items-center justify-content-center gap-2"
          >
            <Plus size={18} />
            Add Resource
          </button>
          {error && (
            <div className="alert alert-danger mt-3 py-2">
              {error}
            </div>
          )}
        </div>
        <div className="card p-3 shadow-sm border-0">
          <h3 className="h6 fw-bold mb-2">Nearby</h3>
          {resources.length === 0 ? (
            <div className="small text-muted">No nearby resources yet</div>
          ) : (
            <ul className="list-group list-group-flush">
              {resources.map(r => (
                <li key={r.id} className="list-group-item d-flex justify-content-between align-items-start">
                  <div>
                    <div className="fw-bold">{r.name}</div>
                    <div className="small text-muted">
                      {r.type} {db.users.getSession()?.id === r.userId ? '• Mine' : ''}
                    </div>
                  </div>
                  </li>
              ))}
            </ul>
          )}
        </div>
        <div className="card p-3 shadow-sm border-0">
          <h3 className="h6 fw-bold mb-2">My Resources</h3>
          {myResources.length === 0 ? (
            <div className="small text-muted">You have not added any resources yet</div>
          ) : (
            <ul className="list-group list-group-flush">
              {myResources.map(r => {
                const [lng, lat] = r.location.coordinates;
                const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
                return (
                  <li key={r.id} className="list-group-item">
                    <div className="d-flex justify-content-between">
                      <div>
                        <div className="fw-bold">{r.name}</div>
                        <div className="small text-muted">{r.type}</div>
                      </div>
                      <div className="d-flex gap-2">
                        <button className="btn btn-outline-success btn-sm" onClick={() => focusResource(r)}>Center</button>
                        <a href={mapsUrl} target="_blank" rel="noreferrer" className="btn btn-outline-secondary btn-sm">Directions</a>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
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
                  <p className="text-muted small">Detect your location to view nearby resources</p>
                </div>
              </div>
            ) : (
              <div style={{ position: 'relative' }}>
                <div
                  ref={mapRef}
                  style={{ height: '500px', width: '100%' }}
                  className="rounded-bottom"
                />
                <div style={{ position: 'absolute', top: 10, left: 10 }} className="bg-white shadow-sm rounded px-3 py-2">
                  <div className="d-flex align-items-center gap-2">
                    <MapPin size={16} className="text-primary" />
                    <span className="small fw-bold">Current Location</span>
                  </div>
                  <div className="small text-muted mt-1" style={{ maxWidth: 280 }}>
                    {currentLocation.name}
                  </div>
                </div>
              </div>
            )}
          </div>
          <div className="p-3 border-top">
            <div className="d-flex justify-content-between align-items-center mb-2">
              <div className="fw-bold">Nearby Resources</div>
              <div className="small text-muted">Sorted by distance</div>
            </div>
            {resources.length === 0 ? (
              <div className="small text-muted">No results</div>
            ) : (
              <div className="row g-3">
                {resources.map(r => {
                  const dist = distanceKmFromCurrent(r);
                  const [lng, lat] = r.location.coordinates;
                  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
                  return (
                    <div key={r.id} className="col-md-6">
                      <div className="border rounded p-3 h-100">
                        <div className="d-flex justify-content-between">
                          <div className="fw-bold">{r.name}</div>
                          <span className="badge bg-light text-secondary">{r.type}</span>
                        </div>
                        <div className="small text-muted mt-1" style={{ minHeight: 20 }}>
                          {r.address || r.description || 'No details'}
                        </div>
                        <div className="small mt-2">
                          <span className="fw-bold">{dist.toFixed(1)} km</span> away
                        </div>
                        <div className="d-flex gap-2 mt-2">
                          {r.phone && (
                            <a href={`tel:${r.phone}`} className="btn btn-outline-primary btn-sm">Call</a>
                          )}
                          <a href={mapsUrl} target="_blank" rel="noreferrer" className="btn btn-outline-secondary btn-sm">Directions</a>
                          <button className="btn btn-outline-success btn-sm" onClick={() => focusResource(r)}>Center</button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Resources;
