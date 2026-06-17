import React, { useEffect, useRef, useState } from 'react';
import { Store, Plus, List, Loader2, Navigation, MapPin, Check, Phone, IndianRupee, PackageCheck } from 'lucide-react';
import { db } from '../services/dbService';
import { FarmCrop, ProductListing, UserProfile } from '../types';
import { useLanguage } from '../contexts/LanguageContext';

interface Location {
  lat: number;
  lng: number;
  name: string;
}

const Sell: React.FC = () => {
  const { t } = useLanguage();
  const [crops, setCrops] = useState<FarmCrop[]>([]);
  const [selectedCropId, setSelectedCropId] = useState<string>('');
  const [quantity, setQuantity] = useState<number>(0);
  const [unit, setUnit] = useState<'kg' | 'quintal' | 'tonne'>('kg');
  const [price, setPrice] = useState<number>(0);
  const [negotiable, setNegotiable] = useState<boolean>(true);
  const [description, setDescription] = useState<string>('');
  const [address, setAddress] = useState<string>('');
  const [currentLocation, setCurrentLocation] = useState<Location | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [myListings, setMyListings] = useState<ProductListing[]>([]);
  const [nearbyListings, setNearbyListings] = useState<ProductListing[]>([]);
  const [radius, setRadius] = useState<number>(20000);
  const [searchCrop, setSearchCrop] = useState<string>('');
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstance = useRef<any>(null);

  useEffect(() => {
    const user = db.users.getSession() as UserProfile | null;
    if (!user) return;
    const load = async () => {
      try {
        const crops = await db.crops.findAll(user.id);
        setCrops(crops);
        const mine = await db.listings.findMine(user.id);
        setMyListings(mine);
      } catch (e: any) {
        setError(e.message || 'Failed to load data');
      }
    };
    load();
  }, []);

  useEffect(() => {
    if ((window as any).L && mapRef.current && currentLocation) {
      initializeMap();
    }
  }, [currentLocation]);

  const initializeMap = () => {
    const L = (window as any).L;
    if (!L || !mapRef.current || !currentLocation) return;
    mapRef.current.innerHTML = '';
    const map = L.map(mapRef.current).setView([currentLocation.lat, currentLocation.lng], 14);
    mapInstance.current = map;
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap contributors' }).addTo(map);
    L.circleMarker([currentLocation.lat, currentLocation.lng], { radius: 6, color: 'blue' }).addTo(map)
      .bindPopup(`<b>Your Location</b><br/>${currentLocation.name}`);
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
          setAddress(locationName);
          await refreshNearbyListings(latitude, longitude);
        } catch {
          setCurrentLocation({ lat: latitude, lng: longitude, name: `${latitude.toFixed(4)}, ${longitude.toFixed(4)}` });
          await refreshNearbyListings(latitude, longitude);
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

  const refreshNearbyListings = async (lat?: number, lng?: number) => {
    const user = db.users.getSession() as UserProfile | null;
    if (!user) return;
    const la = lat ?? currentLocation?.lat;
    const lo = lng ?? currentLocation?.lng;
    if (!la || !lo) return;
    try {
      const list = await db.listings.findNearby(la, lo, radius, searchCrop || undefined);
      setNearbyListings(list);
    } catch (e: any) {
      setError(e.message || 'Failed to load nearby listings');
    }
  };

  const submitListing = async () => {
    const user = db.users.getSession() as UserProfile | null;
    if (!user) return;
    const crop = crops.find(c => c.id === selectedCropId);
    if (!crop) {
      setError('Select a crop to sell');
      return;
    }
    if (quantity <= 0 || price <= 0) {
      setError('Enter valid quantity and price');
      return;
    }
    const listing: ProductListing = {
      id: String(Date.now()),
      userId: user.id,
      cropId: crop.id,
      cropName: crop.name,
      quantity,
      unit,
      price,
      negotiable,
      description,
      address,
      location: currentLocation ? { type: 'Point', coordinates: [currentLocation.lng, currentLocation.lat] } : undefined,
      status: 'ACTIVE',
      createdAt: Date.now()
    };
    setLoading(true);
    try {
      const created = await db.listings.create(listing);
      setMyListings([created, ...myListings]);
      setSelectedCropId('');
      setQuantity(0);
      setPrice(0);
      setNegotiable(true);
      setDescription('');
    } catch (e: any) {
      setError(e.message || 'Failed to create listing');
    }
    setLoading(false);
  };

  const markSold = async (l: ProductListing) => {
    try {
      const updated = await db.listings.update({ ...l, status: 'SOLD' });
      setMyListings(myListings.map(x => x.id === l.id ? updated : x));
    } catch {}
  };

  return (
    <div className="row g-4">
      <div className="col-lg-4 d-flex flex-column gap-4">
        <div className="card p-4 border-0 shadow-sm">
          <h2 className="h5 fw-bold d-flex align-items-center gap-2">
            <Store />
            Sell My Crops
          </h2>
          <div className="mb-3">
            <label className="form-label small fw-bold">Select Crop</label>
            <select className="form-select" value={selectedCropId} onChange={(e) => setSelectedCropId(e.target.value)}>
              <option value="">Choose from My Crops</option>
              {crops.map(c => (
                <option key={c.id} value={c.id}>{c.name} • {c.area} acres</option>
              ))}
            </select>
          </div>
          <div className="mb-3">
            <label className="form-label small fw-bold">Quantity</label>
            <div className="d-flex gap-2">
              <input type="number" className="form-control" value={quantity} onChange={(e) => setQuantity(Number(e.target.value))} placeholder="e.g., 100" />
              <select className="form-select" value={unit} onChange={(e) => setUnit(e.target.value as any)}>
                <option value="kg">kg</option>
                <option value="quintal">quintal</option>
                <option value="tonne">tonne</option>
              </select>
            </div>
          </div>
          <div className="mb-3">
            <label className="form-label small fw-bold">Price</label>
            <div className="input-group">
              <span className="input-group-text"><IndianRupee size={16} /></span>
              <input type="number" className="form-control" value={price} onChange={(e) => setPrice(Number(e.target.value))} placeholder="Price per unit" />
            </div>
            <div className="form-check mt-2">
              <input className="form-check-input" type="checkbox" checked={negotiable} onChange={(e) => setNegotiable(e.target.checked)} id="negotiableCheck" />
              <label className="form-check-label small" htmlFor="negotiableCheck">Negotiable</label>
            </div>
          </div>
          <div className="mb-3">
            <label className="form-label small fw-bold">Description</label>
            <textarea className="form-control" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Quality, moisture, packing, etc." />
          </div>
          <div className="mb-3">
            <label className="form-label small fw-bold">Location</label>
            <div className="d-flex gap-2">
              <button className="btn btn-outline-success d-flex align-items-center gap-2" onClick={detectLocation} disabled={loading}>
                {loading ? <Loader2 className="animate-spin" size={16} /> : <Navigation size={16} />}
                Detect
              </button>
              <input className="form-control" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Address or area name" />
            </div>
            {currentLocation && (
              <div className="small text-muted mt-2">
                <MapPin size={14} /> {currentLocation.name}
              </div>
            )}
          </div>
          <button className="btn btn-primary w-100 d-flex align-items-center justify-content-center gap-2" onClick={submitListing} disabled={loading || !selectedCropId || quantity <= 0 || price <= 0}>
            <Plus size={18} />
            Create Listing
          </button>
          {error && <div className="alert alert-danger mt-3 py-2">{error}</div>}
        </div>
        <div className="card p-3 border-0 shadow-sm">
          <h3 className="h6 fw-bold d-flex align-items-center gap-2">
            <List />
            My Listings
          </h3>
          {myListings.length === 0 ? (
            <div className="small text-muted">No listings yet</div>
          ) : (
            <ul className="list-group list-group-flush">
              {myListings.map(l => (
                <li key={l.id} className="list-group-item d-flex justify-content-between align-items-start">
                  <div>
                    <div className="fw-bold">{l.cropName}</div>
                    <div className="small text-muted">{l.quantity} {l.unit} • ₹{l.price}/{l.unit}</div>
                    <div className="small">{l.status}</div>
                  </div>
                  <div className="d-flex gap-2">
                    {l.status === 'ACTIVE' && (
                      <button className="btn btn-outline-success btn-sm d-flex align-items-center gap-1" onClick={() => markSold(l)}>
                        <PackageCheck size={16} /> Mark Sold
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
      <div className="col-lg-8">
        <div className="card border-0 shadow-sm">
          <div className="card-body p-0">
            <div className="p-3 border-bottom d-flex gap-2 align-items-end">
              <div className="flex-grow-1">
                <label className="form-label small fw-bold">Search Crop</label>
                <input className="form-control" value={searchCrop} onChange={(e) => setSearchCrop(e.target.value)} placeholder="e.g., Bajra, Jowar, Ragi" />
              </div>
              <div style={{ width: 180 }}>
                <label className="form-label small fw-bold">Radius (km)</label>
                <input type="range" min={1} max={50} value={Math.round(radius / 1000)} onChange={(e) => setRadius(Number(e.target.value) * 1000)} className="form-range" />
                <div className="small text-muted">{Math.round(radius / 1000)} km</div>
              </div>
              <button className="btn btn-outline-secondary" onClick={() => refreshNearbyListings()}>Refresh</button>
            </div>
            <div className="p-3 border-bottom">
              <button className="btn btn-success d-flex align-items-center gap-2" onClick={detectLocation} disabled={loading}>
                {loading ? <Loader2 className="animate-spin" size={16} /> : <Navigation size={16} />}
                Detect My Location
              </button>
              {currentLocation && (
                <div className="mt-2 small text-muted d-flex align-items-center gap-2">
                  <MapPin size={14} /> {currentLocation.name}
                </div>
              )}
            </div>
            <div className="p-3">
              {nearbyListings.length === 0 ? (
                <div className="small text-muted">No nearby listings</div>
              ) : (
                <div className="row g-3">
                  {nearbyListings.map(l => {
                    const [lng, lat] = l.location?.coordinates || [0, 0];
                    const mapsUrl = l.location ? `https://www.google.com/maps/search/?api=1&query=${lat},${lng}` : '#';
                    return (
                      <div key={l.id} className="col-md-6">
                        <div className="border rounded p-3 h-100">
                          <div className="d-flex justify-content-between">
                            <div className="fw-bold">{l.cropName}</div>
                            <span className="badge bg-light text-secondary">{l.status}</span>
                          </div>
                          <div className="small text-muted mt-1">{l.quantity} {l.unit} • ₹{l.price}/{l.unit} • {l.negotiable ? 'Negotiable' : 'Fixed'}</div>
                          <div className="small mt-2">{l.address || l.description || 'No details'}</div>
                          <div className="d-flex gap-2 mt-2">
                            {l.location && <a href={mapsUrl} target="_blank" rel="noreferrer" className="btn btn-outline-secondary btn-sm">Directions</a>}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
            <div ref={mapRef} style={{ height: '0px', width: '100%' }} />
          </div>
        </div>
      </div>
    </div>
  );
};

export default Sell;
