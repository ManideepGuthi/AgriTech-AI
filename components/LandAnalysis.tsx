
import React, { useState, useEffect } from 'react';
import { MapPin, FlaskConical, Ruler, Loader2, Check, AlertTriangle, History, Droplets, RotateCw, Trash2 } from 'lucide-react';
import { analyzeLand } from '../services/geminiService';
import { LandAnalysisResult } from '../types';
import { db } from '../services/dbService';
import { useLanguage } from '../contexts/LanguageContext';

const LandAnalysis: React.FC = () => {
  const { t, language } = useLanguage();
  const [formData, setFormData] = useState({
    soilType: 'Red Soil',
    ph: '6.5',
    location: '',
    size: '1 acre',
    waterSource: 'Rainfed'
  });
  const [result, setResult] = useState<LandAnalysisResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState<LandAnalysisResult[]>([]);
  const [geoLocation, setGeoLocation] = useState<string | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [usingAutoLocation, setUsingAutoLocation] = useState(false);

  useEffect(() => {
    loadHistory();
    fetchUserLocation();
  }, [language]);

  const fetchUserLocation = async () => {
    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        async (position) => {
          const { latitude, longitude } = position.coords;
          try {
            const response = await fetch(
              `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`
            );
            const data = await response.json();
            const locationName = data.address?.state || data.address?.region || data.address?.county || 'Current Location';
            setGeoLocation(locationName);
          } catch (err) {
            console.warn('Could not fetch location name from coordinates');
            setGeoLocation('Current Location');
          }
        },
        (error) => {
          console.warn('Geolocation not available:', error.message);
          setLocationError('Location access denied');
        }
      );
    }
  };

  const loadHistory = async () => {
    const user = db.users.getSession();
    if (user) {
      const reports = await db.landReports.findAll(user.id);
      setHistory(reports);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    setUsingAutoLocation(false);
  };

  const useAutoLocation = () => {
    if (geoLocation) {
      setFormData({ ...formData, location: geoLocation });
      setUsingAutoLocation(true);
      setLocationError(null);
    }
  };

  const handleDelete = async (reportId: string, event: React.MouseEvent) => {
    event.stopPropagation();
    if (!reportId) return;

    if (!window.confirm('Are you sure you want to delete this land analysis report? This action cannot be undone.')) {
      return;
    }

    try {
      await db.landReports.delete(reportId);
      // Clear the result if it's the deleted report
      if (result && result.id === reportId) {
        setResult(null);
      }
      // Refresh history from server to ensure consistency
      loadHistory();
    } catch (err) {
      console.error("Failed to delete land report", err);
      alert('Failed to delete the report. Please try again.');
    }
  };



  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    let finalLocation = formData.location.trim();
    
    // Auto-detect location if not provided and geolocation available
    if (!finalLocation && geoLocation) {
      finalLocation = geoLocation;
      setUsingAutoLocation(true);
    }

    // Validate required fields
    if (!finalLocation) {
      setLocationError('Location is required. Please enable location access or enter manually.');
      return;
    }

    if (!formData.soilType) {
      alert('Please select a soil type.');
      return;
    }

    if (!formData.ph || parseFloat(formData.ph) < 0 || parseFloat(formData.ph) > 14) {
      alert('Please enter a valid pH value (0-14).');
      return;
    }

    if (!formData.waterSource) {
      alert('Please select a water source.');
      return;
    }
    
    setLoading(true);
    setLocationError(null);
    try {
      const analysis = await analyzeLand(
        formData.soilType, 
        formData.ph, 
        finalLocation, 
        formData.size,
        formData.waterSource,
        language
      );
      
      const user = db.users.getSession();
      if (user) {
        const fullResult = { 
          ...analysis, 
          userId: user.id,
          soilType: formData.soilType,
          location: finalLocation
        };
        await db.landReports.create(fullResult);
        setResult(fullResult);
        loadHistory();
      }
    } catch (error) {
      setLocationError('Failed to analyze land data. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="row g-4">
      {/* Form Section */}
      <div className="col-lg-4 d-flex flex-column gap-4">
        <div className="card p-4 shadow-sm border-0">
          <h2 className="h5 font-bold text-dark mb-4">{t('land.title')}</h2>
          <form onSubmit={handleSubmit} className="d-flex flex-column gap-3">
            {/* Soil Type - Required */}
            <div>
              <label className="form-label small fw-bold text-secondary mb-1">
                {t('land.soil')} <span className="text-danger">*</span>
              </label>
              <select name="soilType" value={formData.soilType} onChange={handleChange} className="form-select" required>
                <option value="">Select Soil Type</option>
                <option>Red Soil (Ideal for Ragi)</option>
                <option>Black Soil (Cotton Soil)</option>
                <option>Sandy Loam (Bajra)</option>
                <option>Clay</option>
              </select>
            </div>

            {/* Location - Optional with Auto-detect */}
            <div>
              <label className="form-label small fw-bold text-secondary mb-1">
                Location {!formData.location && geoLocation && '(Auto-detected available)'}
              </label>
              <div className="d-flex gap-2">
                <input 
                  type="text" 
                  name="location" 
                  value={formData.location} 
                  onChange={handleChange} 
                  placeholder={geoLocation || "e.g., Karnataka, Tamil Nadu"} 
                  className={`form-control ${locationError ? 'is-invalid' : ''}`}
                />
                {geoLocation && !formData.location && (
                  <button
                    type="button"
                    onClick={useAutoLocation}
                    className="btn btn-outline-success px-3 d-flex align-items-center gap-2"
                    title="Use current location"
                  >
                    <MapPin size={18} />
                    <span className="d-none d-sm-inline">Auto</span>
                  </button>
                )}
              </div>
              {usingAutoLocation && (
                <small className="text-success d-block mt-1">
                  <Check size={14} className="me-1" />
                  Using auto-detected location
                </small>
              )}
              {locationError && (
                <small className="text-danger d-block mt-1">{locationError}</small>
              )}
            </div>

            {/* pH - Required */}
            <div>
              <label className="form-label small fw-bold text-secondary mb-1">
                {t('land.ph')} <span className="text-danger">*</span>
              </label>
              <input 
                type="number" 
                step="0.1" 
                name="ph" 
                value={formData.ph} 
                onChange={handleChange} 
                className="form-control"
                min="0"
                max="14"
                required
              />
              <small className="text-muted d-block mt-1">Range: 0-14</small>
            </div>

            {/* Water Source - Required */}
            <div>
              <label className="form-label small fw-bold text-secondary mb-1">
                {t('land.water')} <span className="text-danger">*</span>
              </label>
              <select name="waterSource" value={formData.waterSource} onChange={handleChange} className="form-select" required>
                <option value="">Select Water Source</option>
                <option>Rainfed</option>
                <option>Borewell</option>
                <option>Canal</option>
              </select>
            </div>

            {/* Size - Optional */}
            <div>
              <label className="form-label small fw-bold text-secondary mb-1">Farm Size</label>
              <select name="size" value={formData.size} onChange={handleChange} className="form-select">
                <option>0.5 acre</option>
                <option>1 acre</option>
                <option>2 acres</option>
                <option>5 acres</option>
                <option>10+ acres</option>
              </select>
            </div>

            <button type="submit" disabled={loading} className="btn btn-success w-100 py-3 mt-2 shadow">
              {loading ? (
                <>
                  <Loader2 className="animate-spin me-2" />
                  Analyzing...
                </>
              ) : (
                <>
                  <FlaskConical size={18} className="me-2" />
                  {t('land.analyze')}
                </>
              )}
            </button>
          </form>
        </div>

        {/* Previous Reports List */}
        <div className="card p-3 shadow-sm border-0">
           <h3 className="h6 fw-bold text-secondary mb-3 d-flex align-items-center gap-2">
             <History size={16} /> {t('land.history')}
           </h3>
           <div className="d-flex flex-column gap-2 overflow-y-auto" style={{ maxHeight: '200px' }}>
              {history.length === 0 ? (
                <p className="text-muted small mb-0">No analysis reports yet</p>
              ) : (
                history.map(item => (
                  <div key={item.id} className="d-flex align-items-center gap-2">
                    <button onClick={() => setResult(item)} className="btn btn-light text-start p-2 border-0 flex-grow-1 rounded-3 hover-shadow">
                       <div className="d-flex justify-content-between align-items-center fw-bold text-dark small">
                          <span className="d-flex align-items-center gap-1">
                            <MapPin size={14} className="text-success" />
                            {item.location || 'Unknown'}
                          </span>
                          <span className="text-success badge bg-success-subtle">{item.suitabilityScore}/100</span>
                       </div>
                    </button>
                    <button
                      className="btn btn-sm btn-outline-danger rounded-circle flex-shrink-0"
                      onClick={(e) => handleDelete(item.id, e)}
                      style={{ width: '32px', height: '32px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                      aria-label="Delete report"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))
              )}
           </div>
        </div>
      </div>

      {/* Results Section */}
      <div className="col-lg-8">
        {result && (
          <div className="card border-0 shadow-sm p-4 animate-fade-in d-flex flex-column gap-4">
            <div className="d-flex flex-wrap align-items-center justify-content-between border-bottom pb-4 gap-3">
               <div>
                  <h3 className="h4 fw-bold text-dark mb-1">{t('land.score')}</h3>
               </div>
               <div className="px-4 py-2 rounded-4 h5 fw-bold mb-0 shadow-sm bg-success-subtle text-success">
                 {result.suitabilityScore}/100
               </div>
            </div>

            <div className="bg-light p-3 rounded-3 border text-dark">
                <div className="mb-2">
                  <strong>Location:</strong> {result.location}
                </div>
                {result.summary}
            </div>

            <div className="row g-4">
              <div className="col-md-6">
                <h4 className="h6 fw-bold text-dark mb-3">{t('land.crops')}</h4>
                <div className="d-flex flex-wrap gap-2">
                  {result.suitableCrops.map((crop, i) => (
                    <span key={i} className="badge bg-success-subtle text-success p-2">{crop}</span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}


      </div>
    </div>
  );
};

export default LandAnalysis;
