
import React, { useState, useEffect } from 'react';
import { Users, Factory, Send, ArrowLeft, Check, Phone, MapPin, Mail, Sprout } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { db } from '../services/dbService';
import { UserProfile, FarmCrop } from '../types';

interface Partner {
  id: string;
  name: string;
  type: 'ngo' | 'mill';
  location: string;
  contact: string;
  description: string;
}

const MOCK_PARTNERS: Partner[] = [
  {
    id: '1',
    name: 'Green Earth NGO',
    type: 'ngo',
    location: 'Bangalore, Karnataka',
    contact: '+91 98765 43210',
    description: 'Supporting sustainable millet farming practices.'
  },
  {
    id: '2',
    name: 'Rural Development Trust',
    type: 'ngo',
    location: 'Anantapur, Andhra Pradesh',
    contact: '+91 98765 43211',
    description: 'Empowering farmers through education and resources.'
  },
  {
    id: '3',
    name: 'Millet Magic Mills',
    type: 'mill',
    location: 'Hyderabad, Telangana',
    contact: '+91 98765 43212',
    description: 'Processing high-quality millet grains for export.'
  },
  {
    id: '4',
    name: 'Sunrise Agro Processing',
    type: 'mill',
    location: 'Pune, Maharashtra',
    contact: '+91 98765 43213',
    description: 'Fair price procurement and processing center.'
  }
];

const Partners: React.FC = () => {
  const { t } = useLanguage();
  const [selectedType, setSelectedType] = useState<'ngo' | 'mill' | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [selectedPartner, setSelectedPartner] = useState<Partner | null>(null);
  const [myCrops, setMyCrops] = useState<FarmCrop[]>([]);
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    selectedCropId: '',
    cropDetails: '',
    message: ''
  });
  const [sent, setSent] = useState(false);

  const user = db.users.getSession();

  useEffect(() => {
    const loadCrops = async () => {
      if (user) {
        try {
          const crops = await db.crops.findAll(user.id);
          setMyCrops(crops);
        } catch (error) {
          console.error('Failed to load crops:', error);
        }
      }
    };
    loadCrops();
  }, []);

  const handleSelectType = (type: 'ngo' | 'mill') => {
    setSelectedType(type);
  };

  const handleBack = () => {
    setSelectedType(null);
    setShowForm(false);
    setSelectedPartner(null);
    setSent(false);
  };

  const handleOpenForm = (partner: Partner) => {
    setSelectedPartner(partner);
    setFormData({
      name: user?.name || '',
      phone: user?.phone || '',
      selectedCropId: '',
      cropDetails: '',
      message: `I am interested in connecting with ${partner.name}.`
    });
    setShowForm(true);
    setSent(false);
  };

  const handleCropSelect = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const cropId = e.target.value;
    const crop = myCrops.find(c => c.id === cropId);
    setFormData({
      ...formData,
      selectedCropId: cropId,
      cropDetails: crop ? `${crop.name} (${crop.variety}) - ${crop.area} Acres, Status: ${crop.status}` : ''
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // Simulate API call
    setTimeout(() => {
      setSent(true);
      setTimeout(() => {
        setShowForm(false);
        setSent(false);
        setSelectedPartner(null);
      }, 2000);
    }, 1000);
  };

  const filteredPartners = MOCK_PARTNERS.filter(p => p.type === selectedType);

  return (
    <div className="container-fluid p-0 animate-fade-in">
      {!selectedType ? (
        <div className="d-flex flex-column gap-4">
          <h2 className="h4 fw-bold text-dark mb-0">{t('partners.title')}</h2>
          <p className="text-secondary">{t('partners.selectOption')}</p>
          
          <div className="row g-4">
            <div className="col-md-6">
              <div 
                className="card h-100 p-5 shadow-sm border-0 cursor-pointer hover-card"
                onClick={() => handleSelectType('ngo')}
                style={{ transition: 'all 0.3s ease', cursor: 'pointer' }}
              >
                <div className="d-flex flex-column align-items-center text-center gap-3">
                  <div className="p-4 bg-success-subtle rounded-circle text-success mb-2">
                    <Users size={48} />
                  </div>
                  <h3 className="h4 fw-bold text-dark">{t('partners.ngos')}</h3>
                  <p className="text-muted">{t('partners.ngoDesc')}</p>
                </div>
              </div>
            </div>
            
            <div className="col-md-6">
              <div 
                className="card h-100 p-5 shadow-sm border-0 cursor-pointer hover-card"
                onClick={() => handleSelectType('mill')}
                style={{ transition: 'all 0.3s ease', cursor: 'pointer' }}
              >
                <div className="d-flex flex-column align-items-center text-center gap-3">
                  <div className="p-4 bg-warning-subtle rounded-circle text-warning mb-2">
                    <Factory size={48} />
                  </div>
                  <h3 className="h4 fw-bold text-dark">{t('partners.mills')}</h3>
                  <p className="text-muted">{t('partners.millDesc')}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="d-flex flex-column gap-4">
          <div className="d-flex align-items-center gap-3">
            <button onClick={handleBack} className="btn btn-light rounded-circle p-2">
              <ArrowLeft size={20} />
            </button>
            <h2 className="h4 fw-bold text-dark mb-0">
              {selectedType === 'ngo' ? t('partners.ngos') : t('partners.mills')}
            </h2>
          </div>

          <div className="row g-4">
            {filteredPartners.map(partner => (
              <div key={partner.id} className="col-md-6 col-lg-4">
                <div className="card h-100 border-0 shadow-sm">
                  <div className="card-body p-4 d-flex flex-column gap-3">
                    <div className="d-flex justify-content-between align-items-start">
                      <h3 className="h5 fw-bold text-dark mb-1">{partner.name}</h3>
                      <span className={`badge ${partner.type === 'ngo' ? 'bg-success-subtle text-success' : 'bg-warning-subtle text-warning-emphasis'}`}>
                        {partner.type === 'ngo' ? 'NGO' : 'Mill'}
                      </span>
                    </div>
                    
                    <p className="text-secondary small mb-0">{partner.description}</p>
                    
                    <div className="d-flex flex-column gap-2 mt-2">
                      <div className="d-flex align-items-center gap-2 text-muted small">
                        <MapPin size={16} />
                        {partner.location}
                      </div>
                      <div className="d-flex align-items-center gap-2 text-muted small">
                        <Phone size={16} />
                        {partner.contact}
                      </div>
                    </div>

                    <button 
                      onClick={() => handleOpenForm(partner)}
                      className="btn btn-outline-success w-100 mt-auto d-flex align-items-center justify-content-center gap-2"
                    >
                      <Send size={16} />
                      {t('partners.sendDetails')}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Send Details Modal */}
      {showForm && selectedPartner && (
        <div className="position-fixed top-0 start-0 w-100 h-100 bg-black bg-opacity-50 d-flex align-items-center justify-content-center z-50 p-3" style={{ zIndex: 1050 }}>
          <div className="card border-0 shadow-lg w-100" style={{ maxWidth: '500px' }}>
            <div className="card-header bg-white border-bottom p-3 d-flex justify-content-between align-items-center">
              <h5 className="mb-0 fw-bold">{t('partners.formTitle')}</h5>
              <button onClick={() => setShowForm(false)} className="btn-close"></button>
            </div>
            <div className="card-body p-4">
              {sent ? (
                <div className="text-center py-5">
                  <div className="d-inline-flex p-3 rounded-circle bg-success-subtle text-success mb-3">
                    <Check size={32} />
                  </div>
                  <h5 className="fw-bold text-dark">{t('partners.success')}</h5>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="d-flex flex-column gap-3">
                  <div className="p-3 bg-light rounded-3 mb-2">
                    <small className="text-muted d-block mb-1">Sending to:</small>
                    <div className="fw-bold">{selectedPartner.name}</div>
                  </div>
                  
                  <div>
                    <label className="form-label small fw-bold">{t('partners.name')}</label>
                    <input 
                      type="text" 
                      className="form-control" 
                      value={formData.name}
                      onChange={e => setFormData({...formData, name: e.target.value})}
                      required 
                    />
                  </div>
                  
                  <div>
                    <label className="form-label small fw-bold">{t('partners.phone')}</label>
                    <input 
                      type="tel" 
                      className="form-control" 
                      value={formData.phone}
                      onChange={e => setFormData({...formData, phone: e.target.value})}
                      required 
                    />
                  </div>

                  {myCrops.length > 0 && (
                    <div>
                      <label className="form-label small fw-bold d-flex align-items-center gap-2">
                        <Sprout size={14} className="text-success" /> Select from My Crops (Optional)
                      </label>
                      <select
                        className="form-select"
                        value={formData.selectedCropId}
                        onChange={handleCropSelect}
                      >
                        <option value="">-- Select a crop to auto-fill --</option>
                        {myCrops.map(crop => (
                          <option key={crop.id} value={crop.id}>
                            {crop.name} ({crop.variety})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div>
                    <label className="form-label small fw-bold">{t('partners.crop')} (Optional)</label>
                    <textarea 
                      className="form-control" 
                      rows={2}
                      value={formData.cropDetails}
                      onChange={e => setFormData({...formData, cropDetails: e.target.value})}
                      placeholder="e.g., 2 acres of Pearl Millet, harvesting in 2 weeks"
                    ></textarea>
                  </div>

                  <div>
                    <label className="form-label small fw-bold">{t('partners.message')}</label>
                    <textarea 
                      className="form-control" 
                      rows={3}
                      value={formData.message}
                      onChange={e => setFormData({...formData, message: e.target.value})}
                    ></textarea>
                  </div>

                  <button type="submit" className="btn btn-success w-100 py-2 mt-2">
                    {t('partners.sendDetails')}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Partners;
