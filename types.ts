
export enum View {
  DASHBOARD = 'DASHBOARD',
  DOCTOR = 'DOCTOR',
  GUIDE = 'GUIDE',
  LAND = 'LAND',
  MAPS = 'MAPS',
  COMMUNITY = 'COMMUNITY',
  PROFILE = 'PROFILE',
  RESOURCES = 'RESOURCES',
  SELL = 'SELL',
  PARTNERS = 'PARTNERS',
}

export type Language = 'en' | 'hi' | 'kn' | 'te';

export interface UserProfile {
  id: string;
  name: string;
  phone: string;
  location: string;
  farmSize: string;
  language: Language;
  joinedDate: number;
}

export interface DiseaseAnalysis {
  id: string;
  userId: string;
  timestamp: number;
  isPlant: boolean;
  plantName: string;
  diagnosis: string;
  confidence: number;
  description: string;
  severity: 'Low' | 'Medium' | 'High';
  interventionPlan: { day: string; action: string }[];
  treatment: string[];
  prevention: string[];
}

export interface ChatMessage {
  role: 'user' | 'model';
  text: string;
  isLoading?: boolean;
}

export interface LandAnalysisResult {
  id: string;
  userId: string;
  timestamp: number;
  suitabilityScore: number;
  suitableCrops: string[];
  soilImprovements: string[];
  waterAnalysis: string;
  rotationRecommendation: string[];
  summary: string;
  soilType?: string;
  location?: string;
}

export interface WeatherData {
  temp: number;
  condition: string;
  humidity: number;
  wind: number;
}

export interface FarmCrop {
  id: string;
  userId: string;
  name: string;
  variety: string;
  area: number;
  sownDate: string;
  status: 'Healthy' | 'At Risk' | 'Ready to Harvest';
}

export interface MarketPrice {
  crop: string;
  price: number;
  trend: 'up' | 'down' | 'stable';
  change: number;
}

export interface YieldEstimate {
  crop: string;
  estimatedYield: string;
  estimatedIncome: string;
  cultivationCost: string;
  profitMargin: string;
  tips: string[];
}

export interface GovtScheme {
  name: string;
  benefits: string;
  eligibility: string;
}

export interface Reminder {
  id: string;
  userId: string;
  title: string;
  description: string;
  date: string;
  time?: string;
  category: 'work' | 'irrigation' | 'pesticide' | 'fertilizer' | 'harvest' | 'other';
  isCompleted: boolean;
  createdAt: number;
}

export interface CommunityPost {
  id: string;
  userId: string;
  userName: string;
  userAvatar?: string;
  content: string;
  images?: string[];
  videos?: string[];
  timestamp: number;
  likes: string[]; // Array of user IDs who liked
  comments: CommunityComment[];
  edited?: boolean;
  editedAt?: number;
}

export interface CommunityComment {
  id: string;
  userId: string;
  userName: string;
  userAvatar?: string;
  content: string;
  timestamp: number;
  likes: string[]; // Array of user IDs who liked
  replies?: CommunityComment[];
}

export interface NavigationContext {
  initialQuery?: string;
}

export interface ResourceItem {
  id: string;
  userId: string;
  name: string;
  type: 'store' | 'resource';
  description?: string;
  phone?: string;
  address?: string;
  location: { type: 'Point'; coordinates: [number, number] };
  createdAt: number;
}

export interface LandArea {
  id: string;
  userId: string;
  name: string;
  points: { lat: number; lng: number }[];
  createdAt: number;
  color?: string;
  notes?: string[];
  areaSqM?: number;
  perimeterM?: number;
  updatedAt?: number;
}

export interface ProductListing {
  id: string;
  userId: string;
  cropId: string;
  cropName: string;
  quantity: number;
  unit: 'kg' | 'quintal' | 'tonne';
  price: number;
  negotiable?: boolean;
  description?: string;
  address?: string;
  location?: { type: 'Point'; coordinates: [number, number] };
  status: 'ACTIVE' | 'SOLD';
  createdAt: number;
}
