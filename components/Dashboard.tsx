
import React, { useEffect, useState } from 'react';
import { CloudSun, Droplets, Wind, Plus, Trash2, Sprout, TrendingUp, TrendingDown, Calculator, Megaphone, X, MapPin, RefreshCw, Calendar, Stethoscope } from 'lucide-react';
import { View, FarmCrop, MarketPrice, YieldEstimate, Reminder } from '../types';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import { db } from '../services/dbService';
import { calculateYieldPotential } from '../services/geminiService';
import { useLanguage } from '../contexts/LanguageContext';
import gsap from 'gsap';
import CalendarModal from './Calendar';

interface DashboardProps {
  onNavigate: (view: View) => void;
}

const COLORS = ['#16a34a', '#ca8a04', '#65a30d', '#854d0e', '#d97706'];

const DEFAULT_MARKET_DATA: MarketPrice[] = [
  { crop: 'Bajra (Pearl Millet)', price: 2350, trend: 'up', change: 120 },
  { crop: 'Jowar (Sorghum)', price: 2900, trend: 'stable', change: 0 },
  { crop: 'Ragi (Finger Millet)', price: 3400, trend: 'up', change: 250 },
  { crop: 'Foxtail Millet', price: 4100, trend: 'down', change: -50 },
];

const STATE_MARKET_DB: Record<string, MarketPrice[]> = {
  'Karnataka': [
    { crop: 'Ragi (Finger Millet)', price: 3600, trend: 'up', change: 150 },
    { crop: 'Jowar (Sorghum)', price: 3100, trend: 'stable', change: 20 },
    { crop: 'Bajra', price: 2400, trend: 'down', change: -40 },
    { crop: 'Little Millet', price: 4500, trend: 'up', change: 300 }
  ],
  'Rajasthan': [
    { crop: 'Bajra (Pearl Millet)', price: 2550, trend: 'up', change: 200 },
    { crop: 'Jowar (Sorghum)', price: 2800, trend: 'down', change: -50 },
    { crop: 'Moong', price: 7200, trend: 'stable', change: 10 },
    { crop: 'Guar', price: 5600, trend: 'up', change: 100 }
  ],
  'Maharashtra': [
    { crop: 'Jowar (Sorghum)', price: 3200, trend: 'up', change: 180 },
    { crop: 'Bajra', price: 2450, trend: 'stable', change: 0 },
    { crop: 'Ragi', price: 3300, trend: 'up', change: 100 },
    { crop: 'Soybean', price: 4600, trend: 'down', change: -120 }
  ]
};

const Dashboard = ({ onNavigate }: DashboardProps) => {
  const { t, language } = useLanguage();
  const [crops, setCrops] = useState<FarmCrop[]>([]);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingCrop, setEditingCrop] = useState<FarmCrop | null>(null);
  const [showCalculator, setShowCalculator] = useState(false);
  const [showCalendar, setShowCalendar] = useState(false);
  const [newCrop, setNewCrop] = useState({ name: 'Pearl Millet (Bajra)', variety: '', area: '', status: 'Healthy' });
  const [tasks, setTasks] = useState<{title: string, desc: string, priority: 'high'|'normal', type: 'crop' | 'reminder', dueDate?: string}[]>([]);
  const [upcomingTasks, setUpcomingTasks] = useState<Reminder[]>([]);
  const [editingReminder, setEditingReminder] = useState<Reminder | null>(null);
  const [showEditReminderModal, setShowEditReminderModal] = useState(false);

  const [location, setLocation] = useState<{city: string, state: string, lat: number, lon: number} | null>(null);
  const [weather, setWeather] = useState<{temp: number, humidity: number, wind: number, condition: string} | null>(null);
  const [marketPrices, setMarketPrices] = useState<MarketPrice[]>(DEFAULT_MARKET_DATA);
  const [isRefreshingLocation, setIsRefreshingLocation] = useState(false);
  const [showManualLocation, setShowManualLocation] = useState(false);
  const [manualLocation, setManualLocation] = useState({ city: '', state: '' });

  const [calcData, setCalcData] = useState({ crop: 'Pearl Millet (Bajra)', area: '1' });
  const [calcResult, setCalcResult] = useState<YieldEstimate | null>(null);
  const [isCalculating, setIsCalculating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const generateSmartTasks = (currentCrops: FarmCrop[]) => {
    const newTasks = [];
    currentCrops.forEach(c => {
      if (c.status === 'At Risk') {
        newTasks.push({
          title: `Inspect ${c.name}`,
          desc: 'Marked as "At Risk". Check for pests immediately.',
          priority: 'high',
          type: 'crop' as const
        });
      }
    });

    if (newTasks.length === 0) {
      newTasks.push({
        title: 'Field Scout',
        desc: 'Routine check of all crop zones suggested.',
        priority: 'normal',
        type: 'crop' as const
      });
    }
    setTasks(newTasks as any);
  };

  const loadData = async () => {
    const user = db.users.getSession();
    if (user) {
      const loadedCrops = await db.crops.findAll(user.id);
      setCrops(loadedCrops);
      generateSmartTasks(loadedCrops);
    }
  };

  const loadReminders = async () => {
    const user = db.users.getSession();
    if (user) {
      const allReminders = await db.reminders.findAll(user.id);
      const today = new Date().toISOString().split('T')[0];
      const future = allReminders.filter(r => r.date >= today && !r.isCompleted);
      setUpcomingTasks(future.sort((a, b) => a.date.localeCompare(b.date)));
    }
  };

  const initializeLocation = () => {
    if (!navigator.geolocation) {
      console.error("Geolocation not supported");
      setLocation({ city: 'Location Unavailable', state: 'Geolocation not supported', lat: 0, lon: 0 });
      return;
    }

    // Clear any existing location to force refresh
    setLocation(null);
    setWeather(null);

    console.log("Requesting current location...");

    // Use getCurrentPosition for initial load to force fresh location
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude, accuracy } = position.coords;
        console.log(`Got location: ${latitude}, ${longitude}, accuracy: ${accuracy}m`);

        try {
          const geoRes = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&zoom=10&addressdetails=1`);
          const geoData = await geoRes.json();
          console.log("Geocoding response:", geoData);

          const city = geoData.address?.city || geoData.address?.town || geoData.address?.village || geoData.address?.municipality || 'Unknown Location';
          const state = geoData.address?.state || geoData.address?.state_district || 'India';

          console.log(`Setting location: ${city}, ${state}`);
          setLocation({ city, state, lat: latitude, lon: longitude });

          if (STATE_MARKET_DB[state]) {
            setMarketPrices(STATE_MARKET_DB[state]);
          }

          const weatherRes = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code`);
          const weatherData = await weatherRes.json();

          setWeather({
            temp: weatherData.current.temperature_2m,
            humidity: weatherData.current.relative_humidity_2m,
            wind: weatherData.current.wind_speed_10m,
            condition: 'Clear'
          });

        } catch (error) {
          console.error("Failed to fetch location/weather", error);
          setLocation({ city: 'Location Unavailable', state: 'Geocoding failed', lat: latitude, lon: longitude });
        }
      },
      (error) => {
        console.error("Geolocation error:", error);
        let errorMessage = 'Location access denied';
        switch(error.code) {
          case error.PERMISSION_DENIED:
            errorMessage = 'Location permission denied';
            break;
          case error.POSITION_UNAVAILABLE:
            errorMessage = 'Location unavailable';
            break;
          case error.TIMEOUT:
            errorMessage = 'Location request timeout';
            break;
        }
        setLocation({ city: 'Location Unavailable', state: errorMessage, lat: 0, lon: 0 });
      },
      {
        enableHighAccuracy: true,
        timeout: 20000,
        maximumAge: 0 // Force fresh location
      }
    );
  };

  const refreshLocation = () => {
    setIsRefreshingLocation(true);
    initializeLocation();
    setTimeout(() => setIsRefreshingLocation(false), 3000);
  };

  const refreshWeather = async (lat: number, lon: number) => {
    try {
      const weatherRes = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code`);
      const weatherData = await weatherRes.json();

      setWeather({
        temp: weatherData.current.temperature_2m,
        humidity: weatherData.current.relative_humidity_2m,
        wind: weatherData.current.wind_speed_10m,
        condition: 'Clear'
      });
    } catch (error) {
      console.error("Failed to refresh weather", error);
    }
  };

  useEffect(() => {
    loadData();
    loadReminders();
    initializeLocation();

    // Set up periodic location refresh every 10 minutes
    const locationInterval = setInterval(() => {
      refreshLocation();
    }, 10 * 60 * 1000); // 10 minutes

    // Set up periodic weather refresh every 30 minutes
    const weatherInterval = setInterval(() => {
      if (location) {
        refreshWeather(location.lat, location.lon);
      }
    }, 30 * 60 * 1000); // 30 minutes

    gsap.fromTo(".gsap-fade-up",
      { opacity: 0, y: 30 },
      { opacity: 1, y: 0, duration: 0.6, stagger: 0.1, ease: "power2.out" }
    );

    // Cleanup intervals on unmount
    return () => {
      clearInterval(locationInterval);
      clearInterval(weatherInterval);
    };
  }, [language]);

  const handleDelete = async (id: string) => {
    if (confirm('Are you sure you want to delete this crop?')) {
      await db.crops.delete(id);
      loadData();
    }
  };

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCrop.variety || !newCrop.area) {
      alert('Please fill in all fields');
      return;
    }

    setIsSaving(true);
    try {
      const user = db.users.getSession();
      console.log('User session:', user);
      if (user) {
        console.log('Creating crop with data:', {
          id: Date.now().toString(),
          userId: user.id,
          name: newCrop.name,
          variety: newCrop.variety,
          area: parseFloat(newCrop.area),
          sownDate: new Date().toISOString().split('T')[0],
          status: newCrop.status as any
        });
        await db.crops.create({
          id: Date.now().toString(),
          userId: user.id,
          name: newCrop.name,
          variety: newCrop.variety,
          area: parseFloat(newCrop.area),
          sownDate: new Date().toISOString().split('T')[0],
          status: newCrop.status as any
        });
        setShowAddModal(false);
        setNewCrop({ name: 'Pearl Millet (Bajra)', variety: '', area: '', status: 'Healthy' });
        loadData();
      } else {
        alert('User session not found. Please log in again.');
      }
    } catch (error) {
      alert('Failed to add crop. Please try again.');
      console.error('Error adding crop:', error);
    } finally {
      setIsSaving(false);
    }
  };

  const handleEditClick = (crop: FarmCrop) => {
    setEditingCrop(crop);
    setNewCrop({ name: crop.name, variety: crop.variety, area: crop.area.toString(), status: crop.status });
    setShowEditModal(true);
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCrop || !newCrop.variety || !newCrop.area) {
      alert('Please fill in all fields');
      return;
    }

    setIsSaving(true);
    try {
      const user = db.users.getSession();
      if (user) {
        // Delete old crop and create new one (since dbService doesn't have update)
        await db.crops.delete(editingCrop.id);
        await db.crops.create({
          id: editingCrop.id,
          userId: user.id,
          name: newCrop.name,
          variety: newCrop.variety,
          area: parseFloat(newCrop.area),
          sownDate: editingCrop.sownDate,
          status: newCrop.status as any
        });
        setShowEditModal(false);
        setEditingCrop(null);
        setNewCrop({ name: 'Pearl Millet (Bajra)', variety: '', area: '', status: 'Healthy' });
        loadData();
      }
    } catch (error) {
      alert('Failed to update crop. Please try again.');
      console.error(error);
    } finally {
      setIsSaving(false);
    }
  };

  const handleEditReminder = (reminder: Reminder) => {
    setEditingReminder(reminder);
    setShowEditReminderModal(true);
  };

  const handleDeleteReminder = async (id: string) => {
    if (confirm('Are you sure you want to delete this reminder?')) {
      await db.reminders.delete(id);
      loadReminders();
    }
  };

  const handleEditReminderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingReminder) return;

    setIsSaving(true);
    try {
      const user = db.users.getSession();
      if (user) {
        await db.reminders.update(editingReminder);
        setShowEditReminderModal(false);
        setEditingReminder(null);
        loadReminders();
      }
    } catch (error) {
      alert('Failed to update reminder. Please try again.');
      console.error(error);
    } finally {
      setIsSaving(false);
    }
  };

  const handleCalculate = async () => {
    setIsCalculating(true);
    try {
      const result = await calculateYieldPotential(calcData.crop, calcData.area);
      setCalcResult(result);
    } catch (e) {
      console.error(e);
    } finally {
      setIsCalculating(false);
    }
  };

  const chartData = crops.map(c => ({ name: c.name, value: c.area }));

  return (
    <>
      <div className="d-flex flex-column gap-4">
        <header className="card p-4 border-0 shadow-sm gsap-fade-up">
          <div className="d-flex flex-column flex-md-row justify-content-between align-items-start align-items-md-center gap-3">
            <div>
              <h2 className="h4 fw-bold text-dark mb-1">{t('dashboard.overview')}</h2>
              <div className="d-flex align-items-center gap-2 text-secondary small">
                <Calendar size={14} />
                <span>{new Date().toLocaleDateString(language === 'en' ? 'en-IN' : language, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</span>
                {location && (
                  <>
                    <span className="mx-1">•</span>
                    <span className="badge bg-success-subtle text-success border border-success-subtle d-flex align-items-center gap-1">
                      <MapPin size={10} /> {location.city}, {location.state}
                    </span>
                  </>
                )}
              </div>
            </div>
            <div className="d-flex gap-2">
              <button
                onClick={() => setShowCalendar(true)}
                className="btn btn-light rounded-circle p-3 d-flex align-items-center justify-content-center"
                title="Calendar & Reminders"
              >
                <Calendar size={24} className="text-success" />
              </button>
              <button
                onClick={() => setShowCalculator(true)}
                className="btn btn-light rounded-circle p-3 d-flex align-items-center justify-content-center"
                title={t('dashboard.profitCalc')}
              >
                <Calculator size={24} className="text-secondary" />
              </button>
              <button onClick={() => setShowAddModal(true)} className="btn btn-success rounded-circle p-3 shadow-sm d-flex align-items-center justify-content-center">
                <Plus size={24} />
              </button>
            </div>
          </div>
        </header>

        {/* Market Ticker */}
        <div className="gsap-fade-up">
          <h3 className="h6 fw-bold text-dark mb-2 px-1">{t('dashboard.market')}</h3>
          <div className="d-flex gap-3 overflow-x-auto pb-2 px-1">
            {marketPrices.map((item, idx) => (
              <div key={idx} className="card p-3 border-0 shadow-sm flex-shrink-0" style={{ minWidth: '160px' }}>
                <span className="text-secondary text-uppercase fw-bold" style={{ fontSize: '0.7rem' }}>{item.crop}</span>
                <div className="d-flex align-items-center gap-2 mt-2">
                  <span className="h5 mb-0 fw-bold text-dark">₹{item.price}</span>
                  {item.trend === 'up' && <TrendingUp size={16} className="text-success" />}
                  {item.trend === 'down' && <TrendingDown size={16} className="text-danger" />}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="row g-4">
          {/* Main Stats Column */}
          <div className="col-lg-8 d-flex flex-column gap-4">

            {/* Weather Widget */}
            <div className="card border-0 text-white gsap-fade-up" style={{ background: 'linear-gradient(135deg, #15803d 0%, #14532d 100%)' }}>
              <div className="card-body p-4 position-relative overflow-hidden">

                <div className="d-flex justify-content-between align-items-start position-relative z-1">
                  <div>
                    <div className="d-flex align-items-center gap-2 mb-1">
                      <p className="text-white-50 mb-0 fw-medium">{t('dashboard.weather')}</p>
                      <div className="d-flex gap-1">
                        <button
                          onClick={refreshLocation}
                          disabled={isRefreshingLocation}
                          className="btn btn-sm btn-light rounded-circle p-1 d-flex align-items-center justify-content-center"
                          title="Refresh Location & Weather"
                          style={{ width: '24px', height: '24px' }}
                        >
                          <RefreshCw size={12} className={isRefreshingLocation ? 'animate-spin' : ''} />
                        </button>
                        <button
                          onClick={() => setShowManualLocation(true)}
                          className="btn btn-sm btn-light rounded-circle p-1 d-flex align-items-center justify-content-center"
                          title="Set Location Manually"
                          style={{ width: '24px', height: '24px' }}
                        >
                          <MapPin size={12} />
                        </button>
                      </div>
                    </div>
                    <div className="d-flex align-items-baseline gap-1">
                      {weather ? (
                        <h3 className="display-4 fw-bold mb-0">{Math.round(weather.temp)}°</h3>
                      ) : (
                        <h3 className="display-4 fw-bold mb-0"><RefreshCw className="animate-spin" size={32} /></h3>
                      )}
                      <span className="h4 fw-medium text-white-50">C</span>
                    </div>
                    {/* Smart Advisory */}
                    <div className="mt-4 bg-white bg-opacity-10 p-3 rounded-3 border border-white border-opacity-25 d-flex align-items-start gap-3">
                      <Megaphone size={20} className="flex-shrink-0 text-warning" />
                      <div>
                        <p className="small fw-bold text-warning text-uppercase mb-0">{t('dashboard.advisory')}</p>
                        <p className="small fw-medium mb-0 lh-sm">
                          {weather && weather.humidity > 65
                            ? "Humidity is high. Avoid evening irrigation."
                            : "Weather is clear. Good time for fertilizer."}
                        </p>
                      </div>
                    </div>
                  </div>
                  <CloudSun size={64} className="text-warning opacity-75" />
                </div>

                <div className="mt-4 d-flex gap-3 small fw-medium">
                  <div className="d-flex align-items-center gap-2 bg-white bg-opacity-10 px-3 py-2 rounded-3">
                    <Droplets size={16} className="text-info" />
                    <span>{weather ? `${weather.humidity}%` : '--%'}</span>
                  </div>
                  <div className="d-flex align-items-center gap-2 bg-white bg-opacity-10 px-3 py-2 rounded-3">
                    <Wind size={16} className="text-white-50" />
                    <span>{weather ? `${weather.wind} km/h` : '--'}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Smart Tasks */}
            <div className="card border-0 shadow-sm gsap-fade-up">
              <div className="card-body p-4">
                <h3 className="h6 fw-bold text-dark mb-4 d-flex align-items-center gap-2">
                  <Calendar size={20} className="text-success" /> {t('dashboard.tasks')}
                </h3>
                <div className="d-flex flex-column gap-3">
                  {/* Crop Tasks */}
                  {tasks.map((task, idx) => (
                    <div key={`crop-${idx}`} className={`p-3 rounded-3 border-start border-4 d-flex justify-content-between align-items-center ${task.priority === 'high' ? 'border-danger bg-danger-subtle' : 'border-primary bg-primary-subtle'}`}>
                      <div>
                        <h4 className={`h6 fw-bold mb-1 ${task.priority === 'high' ? 'text-danger' : 'text-primary'}`}>{task.title}</h4>
                        <p className={`small mb-0 ${task.priority === 'high' ? 'text-danger' : 'text-primary'} opacity-75`}>{task.desc}</p>
                      </div>
                      <button className="btn btn-sm btn-light fw-bold text-secondary shadow-sm">Done</button>
                    </div>
                  ))}

                  {/* Upcoming Reminders */}
                  {upcomingTasks.length > 0 && (
                    <>
                      <div className="mt-2 pt-2 border-top">
                        <p className="small fw-bold text-secondary mb-2">📅 Upcoming Tasks</p>
                        {upcomingTasks.slice(0, 3).map((reminder) => (
                          <div key={reminder.id} className="p-2 rounded-2 bg-warning-subtle border-start border-3 border-warning mb-2">
                            <div className="d-flex justify-content-between align-items-start">
                              <div className="flex-grow-1">
                                <p className="fw-bold small mb-0 text-warning">{reminder.title}</p>
                                <p className="small text-muted mb-1">
                                  {new Date(reminder.date).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' })}
                                  {reminder.time && ` at ${reminder.time}`}
                                </p>
                                <span className={`badge badge-sm text-capitalize`} style={{ fontSize: '0.7rem' }}>
                                  {reminder.category}
                                </span>
                              </div>
                              <div className="d-flex gap-1">
                                <button
                                  onClick={() => handleEditReminder(reminder)}
                                  className="btn btn-sm btn-outline-warning border-0 p-1"
                                  title="Edit reminder"
                                >
                                  ✏️
                                </button>
                                <button
                                  onClick={() => handleDeleteReminder(reminder.id)}
                                  className="btn btn-sm btn-outline-danger border-0 p-1"
                                  title="Delete reminder"
                                >
                                  🗑️
                                </button>
                              </div>
                            </div>
                          </div>
                        ))}
                        {upcomingTasks.length > 3 && (
                          <button
                            onClick={() => setShowCalendar(true)}
                            className="btn btn-sm btn-outline-warning w-100 mt-2"
                          >
                            View All ({upcomingTasks.length})
                          </button>
                        )}
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Crop List */}
            <div className="gsap-fade-up">
              <div className="d-flex justify-content-between align-items-center mb-3">
                <h3 className="h5 fw-bold text-dark mb-0">{t('dashboard.myCrops')}</h3>
              </div>

              <div className="d-flex flex-column gap-3">
                {crops.length === 0 ? (
                  <div className="p-5 text-center bg-white border border-dashed rounded-4 text-muted">
                    {t('dashboard.noCrops')}
                  </div>
                ) : (
                  crops.map((crop) => (
                    <div key={crop.id} className="card border-0 shadow-sm p-3">
                      <div className="d-flex justify-content-between align-items-center">
                        <div className="d-flex align-items-center gap-3">
                          <div className="bg-warning-subtle text-warning p-3 rounded-3 d-flex align-items-center justify-content-center">
                            <Sprout size={24} />
                          </div>
                          <div>
                            <h4 className="h6 fw-bold text-dark mb-0">{crop.name}</h4>
                            <p className="small text-muted fw-medium mb-0">{crop.variety} • {crop.area} Acres</p>
                          </div>
                        </div>
                        <div className="d-flex align-items-center gap-2">
                          <span className={`badge rounded-pill ${crop.status === 'Healthy' ? 'bg-success-subtle text-success' :
                              crop.status === 'At Risk' ? 'bg-danger-subtle text-danger' : 'bg-primary-subtle text-primary'
                            }`}>
                            {crop.status}
                          </span>
                          <button
                            onClick={() => handleEditClick(crop)}
                            className="btn btn-sm btn-outline-primary text-primary border-0"
                            title="Edit crop"
                          >
                            ✏️
                          </button>
                          <button
                            onClick={() => handleDelete(crop.id)}
                            className="btn btn-sm btn-outline-danger text-danger border-0"
                            title="Delete crop"
                          >
                            <Trash2 size={18} />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Sidebar Column */}
          <div className="col-lg-4 d-flex flex-column gap-4 gsap-fade-up">
            {/* Quick Actions */}
            <div className="row g-3">
              <div className="col-6">
                <button
                  onClick={() => onNavigate(View.DOCTOR)}
                  className="btn btn-light w-100 h-100 p-4 rounded-4 shadow-sm d-flex flex-column align-items-center justify-content-center gap-2 border bg-white"
                >
                  <Stethoscope size={24} className="text-danger" />
                  <span className="fw-bold text-secondary small">{t('nav.doctor')}</span>
                </button>
              </div>
              <div className="col-6">
                <button
                  onClick={() => onNavigate(View.LAND)}
                  className="btn btn-light w-100 h-100 p-4 rounded-4 shadow-sm d-flex flex-column align-items-center justify-content-center gap-2 border bg-white"
                >
                  <MapPin size={24} className="text-primary" />
                  <span className="fw-bold text-secondary small">{t('nav.land')}</span>
                </button>
              </div>
            </div>

            {/* Chart */}
            {chartData.length > 0 && (
              <div className="card border-0 shadow-sm h-100">
                <div className="card-body p-4 d-flex flex-column h-100">
                  <h3 className="h6 fw-bold text-dark mb-4">Land Usage</h3>
                  <div className="flex-grow-1" style={{ minHeight: '200px' }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={chartData}
                          cx="50%"
                          cy="50%"
                          innerRadius={50}
                          outerRadius={70}
                          paddingAngle={5}
                          dataKey="value"
                          stroke="none"
                        >
                          {chartData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Add Crop Modal */}
        {showAddModal && (
          <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }} tabIndex={-1}>
            <div className="modal-dialog modal-dialog-centered">
              <div className="modal-content rounded-4 border-0 shadow-lg">
                <div className="modal-body p-4">
                  <h3 className="h5 fw-bold mb-4 text-dark">{t('dashboard.addCrop')}</h3>
                  <form onSubmit={handleAddSubmit} className="d-flex flex-column gap-3">
                    <div>
                      <label className="form-label small fw-bold text-secondary mb-1">Crop Type</label>
                      <select
                        className="form-select"
                        value={newCrop.name}
                        onChange={e => setNewCrop({ ...newCrop, name: e.target.value })}
                      >
                        <option>Pearl Millet (Bajra)</option>
                        <option>Finger Millet (Ragi)</option>
                        <option>Sorghum (Jowar)</option>
                        <option>Foxtail Millet</option>
                      </select>
                    </div>
                    <div>
                      <label className="form-label small fw-bold text-secondary mb-1">Variety Name</label>
                      <input
                        type="text"
                        className="form-control"
                        value={newCrop.variety}
                        onChange={e => setNewCrop({ ...newCrop, variety: e.target.value })}
                        required
                      />
                    </div>
                    <div>
                      <label className="form-label small fw-bold text-secondary mb-1">Area (Acres)</label>
                      <input
                        type="number"
                        step="0.1"
                        className="form-control"
                        value={newCrop.area}
                        onChange={e => setNewCrop({ ...newCrop, area: e.target.value })}
                        required
                      />
                    </div>
                    <div>
                      <label className="form-label small fw-bold text-secondary mb-1">Status</label>
                      <select
                        className="form-select"
                        value={newCrop.status}
                        onChange={e => setNewCrop({ ...newCrop, status: e.target.value })}
                      >
                        <option>Healthy</option>
                        <option>At Risk</option>
                        <option>Ready to Harvest</option>
                      </select>
                    </div>
                    <div className="d-flex gap-3 pt-3">
                      <button type="button" onClick={() => setShowAddModal(false)} className="btn btn-light flex-grow-1">Cancel</button>
                      <button type="submit" disabled={isSaving} className="btn btn-success flex-grow-1">{isSaving ? "Saving..." : "Save"}</button>
                    </div>
                  </form>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Edit Crop Modal */}
        {showEditModal && editingCrop && (
          <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }} tabIndex={-1}>
            <div className="modal-dialog modal-dialog-centered">
              <div className="modal-content rounded-4 border-0 shadow-lg">
                <div className="modal-body p-4">
                  <h3 className="h5 fw-bold mb-4 text-dark">Edit Crop</h3>
                  <form onSubmit={handleEditSubmit} className="d-flex flex-column gap-3">
                    <div>
                      <label className="form-label small fw-bold text-secondary mb-1">Crop Type</label>
                      <select
                        className="form-select"
                        value={newCrop.name}
                        onChange={e => setNewCrop({ ...newCrop, name: e.target.value })}
                      >
                        <option>Pearl Millet (Bajra)</option>
                        <option>Finger Millet (Ragi)</option>
                        <option>Sorghum (Jowar)</option>
                        <option>Foxtail Millet</option>
                      </select>
                    </div>
                    <div>
                      <label className="form-label small fw-bold text-secondary mb-1">Variety Name</label>
                      <input
                        type="text"
                        className="form-control"
                        value={newCrop.variety}
                        onChange={e => setNewCrop({ ...newCrop, variety: e.target.value })}
                        required
                      />
                    </div>
                    <div>
                      <label className="form-label small fw-bold text-secondary mb-1">Area (Acres)</label>
                      <input
                        type="number"
                        step="0.1"
                        className="form-control"
                        value={newCrop.area}
                        onChange={e => setNewCrop({ ...newCrop, area: e.target.value })}
                        required
                      />
                    </div>
                    <div>
                      <label className="form-label small fw-bold text-secondary mb-1">Status</label>
                      <select
                        className="form-select"
                        value={newCrop.status}
                        onChange={e => setNewCrop({ ...newCrop, status: e.target.value })}
                      >
                        <option>Healthy</option>
                        <option>At Risk</option>
                        <option>Ready to Harvest</option>
                      </select>
                    </div>
                    <div className="d-flex gap-3 pt-3">
                      <button type="button" onClick={() => { setShowEditModal(false); setEditingCrop(null); }} className="btn btn-light flex-grow-1">Cancel</button>
                      <button type="submit" disabled={isSaving} className="btn btn-primary flex-grow-1">{isSaving ? 'Updating...' : 'Update'}</button>
                    </div>
                  </form>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Edit Reminder Modal */}
        {showEditReminderModal && editingReminder && (
          <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }} tabIndex={-1}>
            <div className="modal-dialog modal-dialog-centered">
              <div className="modal-content rounded-4 border-0 shadow-lg">
                <div className="modal-body p-4">
                  <h3 className="h5 fw-bold mb-4 text-dark">Edit Reminder</h3>
                  <form onSubmit={handleEditReminderSubmit} className="d-flex flex-column gap-3">
                    <div>
                      <label className="form-label small fw-bold text-secondary mb-1">Title</label>
                      <input
                        type="text"
                        className="form-control"
                        value={editingReminder.title}
                        onChange={e => setEditingReminder({ ...editingReminder, title: e.target.value })}
                        required
                      />
                    </div>
                    <div>
                      <label className="form-label small fw-bold text-secondary mb-1">Date</label>
                      <input
                        type="date"
                        className="form-control"
                        value={editingReminder.date}
                        onChange={e => setEditingReminder({ ...editingReminder, date: e.target.value })}
                        required
                      />
                    </div>
                    <div>
                      <label className="form-label small fw-bold text-secondary mb-1">Time</label>
                      <input
                        type="time"
                        className="form-control"
                        value={editingReminder.time || ''}
                        onChange={e => setEditingReminder({ ...editingReminder, time: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="form-label small fw-bold text-secondary mb-1">Category</label>
                      <select
                        className="form-select"
                        value={editingReminder.category}
                        onChange={e => setEditingReminder({ ...editingReminder, category: e.target.value as Reminder['category'] })}
                      >
                        <option value="irrigation">Irrigation</option>
                        <option value="fertilizer">Fertilizer</option>
                        <option value="pesticide">Pesticide</option>
                        <option value="harvest">Harvest</option>
                        <option value="other">Other</option>
                      </select>
                    </div>
                    <div>
                      <label className="form-label small fw-bold text-secondary mb-1">Description</label>
                      <textarea
                        className="form-control"
                        rows={3}
                        value={editingReminder.description || ''}
                        onChange={e => setEditingReminder({ ...editingReminder, description: e.target.value })}
                      />
                    </div>
                    <div className="d-flex gap-3 pt-3">
                      <button type="button" onClick={() => { setShowEditReminderModal(false); setEditingReminder(null); }} className="btn btn-light flex-grow-1">Cancel</button>
                      <button type="submit" disabled={isSaving} className="btn btn-warning flex-grow-1">{isSaving ? 'Updating...' : 'Update'}</button>
                    </div>
                  </form>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Calculator Modal */}
        {showCalculator && (
          <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }} tabIndex={-1}>
            <div className="modal-dialog modal-dialog-centered">
              <div className="modal-content rounded-4 border-0 shadow-lg">
                <div className="p-3 border-bottom d-flex justify-content-between align-items-center">
                  <h5 className="m-0 fw-bold">{t('dashboard.profitCalc')}</h5>
                  <button onClick={() => setShowCalculator(false)} className="btn-close"></button>
                </div>
                <div className="p-4">
                  {!calcResult ? (
                    <div className="d-flex flex-column gap-3">
                      <div>
                        <label className="form-label small fw-bold text-secondary mb-1">Crop</label>
                        <select className="form-select" value={calcData.crop} onChange={e => setCalcData({ ...calcData, crop: e.target.value })}>
                          <option>Pearl Millet (Bajra)</option>
                          <option>Finger Millet (Ragi)</option>
                          <option>Sorghum (Jowar)</option>
                        </select>
                      </div>
                      <div>
                        <label className="form-label small fw-bold text-secondary mb-1">Acres</label>
                        <input type="number" className="form-control" value={calcData.area} onChange={e => setCalcData({ ...calcData, area: e.target.value })} />
                      </div>
                      <button onClick={handleCalculate} disabled={isCalculating} className="btn btn-success w-100">{isCalculating ? 'Calculating...' : 'Calculate'}</button>
                    </div>
                  ) : (
                    <div className="d-flex flex-column gap-3">
                      <div className="alert alert-success m-0">
                        <h6 className="fw-bold">{t('dashboard.income')}: {calcResult.estimatedIncome}</h6>
                        <p className="mb-0 small">{t('dashboard.yield')}: {calcResult.estimatedYield}</p>
                      </div>
                      <button onClick={() => setCalcResult(null)} className="btn btn-light w-100">Back</button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Calendar Modal */}
        {showCalendar && <CalendarModal onClose={() => { setShowCalendar(false); loadReminders(); }} />}

        {/* Manual Location Modal */}
        {showManualLocation && (
          <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }} tabIndex={-1}>
            <div className="modal-dialog modal-dialog-centered">
              <div className="modal-content rounded-4 border-0 shadow-lg">
                <div className="modal-body p-4">
                  <h3 className="h5 fw-bold mb-4 text-dark">Set Location Manually</h3>
                  <form onSubmit={(e) => {
                    e.preventDefault();
                    if (!manualLocation.city || !manualLocation.state) {
                      alert('Please fill in both city and state');
                      return;
                    }
                    setLocation({ city: manualLocation.city, state: manualLocation.state, lat: 0, lon: 0 });
                    if (STATE_MARKET_DB[manualLocation.state]) {
                      setMarketPrices(STATE_MARKET_DB[manualLocation.state]);
                    }
                    setShowManualLocation(false);
                    setManualLocation({ city: '', state: '' });
                  }} className="d-flex flex-column gap-3">
                    <div>
                      <label className="form-label small fw-bold text-secondary mb-1">City</label>
                      <input
                        type="text"
                        className="form-control"
                        value={manualLocation.city}
                        onChange={e => setManualLocation({ ...manualLocation, city: e.target.value })}
                        placeholder="Enter city name"
                        required
                      />
                    </div>
                    <div>
                      <label className="form-label small fw-bold text-secondary mb-1">State</label>
                      <select
                        className="form-select"
                        value={manualLocation.state}
                        onChange={e => setManualLocation({ ...manualLocation, state: e.target.value })}
                        required
                      >
                        <option value="">Select state</option>
                        <option value="Andhra Pradesh">Andhra Pradesh</option>
                        <option value="Arunachal Pradesh">Arunachal Pradesh</option>
                        <option value="Assam">Assam</option>
                        <option value="Bihar">Bihar</option>
                        <option value="Chhattisgarh">Chhattisgarh</option>
                        <option value="Goa">Goa</option>
                        <option value="Gujarat">Gujarat</option>
                        <option value="Haryana">Haryana</option>
                        <option value="Himachal Pradesh">Himachal Pradesh</option>
                        <option value="Jharkhand">Jharkhand</option>
                        <option value="Karnataka">Karnataka</option>
                        <option value="Kerala">Kerala</option>
                        <option value="Madhya Pradesh">Madhya Pradesh</option>
                        <option value="Maharashtra">Maharashtra</option>
                        <option value="Manipur">Manipur</option>
                        <option value="Meghalaya">Meghalaya</option>
                        <option value="Mizoram">Mizoram</option>
                        <option value="Nagaland">Nagaland</option>
                        <option value="Odisha">Odisha</option>
                        <option value="Punjab">Punjab</option>
                        <option value="Rajasthan">Rajasthan</option>
                        <option value="Sikkim">Sikkim</option>
                        <option value="Tamil Nadu">Tamil Nadu</option>
                        <option value="Telangana">Telangana</option>
                        <option value="Tripura">Tripura</option>
                        <option value="Uttar Pradesh">Uttar Pradesh</option>
                        <option value="Uttarakhand">Uttarakhand</option>
                        <option value="West Bengal">West Bengal</option>
                      </select>
                    </div>
                    <div className="d-flex gap-3 pt-3">
                      <button type="button" onClick={() => { setShowManualLocation(false); setManualLocation({ city: '', state: '' }); }} className="btn btn-light flex-grow-1">Cancel</button>
                      <button type="submit" className="btn btn-primary flex-grow-1">Set Location</button>
                    </div>
                  </form>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
};

export default Dashboard;





