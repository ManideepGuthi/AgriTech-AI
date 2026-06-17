import { DiseaseAnalysis, FarmCrop, LandAnalysisResult, UserProfile, Reminder, CommunityPost, CommunityComment, ResourceItem, LandArea, ProductListing } from "../types";

const API_BASE = '/api';

export const db = {
  users: {
    async create(user: UserProfile): Promise<UserProfile> {
      const response = await fetch(`${API_BASE}/users`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(user)
      });
      if (!response.ok) {
        const error = await response.text();
        throw new Error(error);
      }
      const createdUser = await response.json();
      localStorage.setItem('agritech_session_user', JSON.stringify(createdUser));
      return createdUser;
    },
    async findOne(phone: string): Promise<UserProfile | null> {
      const response = await fetch(`${API_BASE}/users?phone=${phone}`);
      if (!response.ok) throw new Error('Failed to fetch user');
      return await response.json();
    },
    async update(user: UserProfile): Promise<UserProfile> {
      const response = await fetch(`${API_BASE}/users/${user.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(user)
      });
      if (!response.ok) {
        const error = await response.text();
        throw new Error(error);
      }
      const updatedUser = await response.json();
      localStorage.setItem('agritech_session_user', JSON.stringify(updatedUser));
      return updatedUser;
    },
    getSession(): UserProfile | null {
      const u = localStorage.getItem('agritech_session_user');
      return u ? JSON.parse(u) : null;
    },
    logout() {
      localStorage.removeItem('agritech_session_user');
    }
  },

  crops: {
    async findAll(userId: string): Promise<FarmCrop[]> {
      const response = await fetch(`${API_BASE}/crops?userId=${userId}`);
      if (!response.ok) throw new Error('Failed to fetch crops');
      return await response.json();
    },
    async create(crop: FarmCrop): Promise<FarmCrop> {
      const response = await fetch(`${API_BASE}/crops`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(crop)
      });
      if (!response.ok) {
        const error = await response.text();
        throw new Error(error);
      }
      return await response.json();
    },
    async delete(id: string) {
      const response = await fetch(`${API_BASE}/crops/${id}`, {
        method: 'DELETE'
      });
      if (!response.ok) {
        const error = await response.text();
        throw new Error(error);
      }
    }
  },

  scans: {
    async findAll(userId: string): Promise<DiseaseAnalysis[]> {
      const response = await fetch(`${API_BASE}/scans?userId=${userId}`);
      if (!response.ok) throw new Error('Failed to fetch scans');
      return await response.json();
    },
    async create(scan: DiseaseAnalysis): Promise<DiseaseAnalysis> {
      const response = await fetch(`${API_BASE}/scans`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(scan)
      });
      if (!response.ok) {
        const error = await response.text();
        throw new Error(error);
      }
      return await response.json();
    },
    async delete(id: string) {
      const response = await fetch(`${API_BASE}/scans/${id}`, {
        method: 'DELETE'
      });
      if (!response.ok) {
        const error = await response.text();
        throw new Error(error);
      }
    }
  },

  landReports: {
    async findAll(userId: string): Promise<LandAnalysisResult[]> {
      const response = await fetch(`${API_BASE}/land-reports?userId=${userId}`);
      if (!response.ok) throw new Error('Failed to fetch land reports');
      return await response.json();
    },
    async create(report: LandAnalysisResult): Promise<LandAnalysisResult> {
      const response = await fetch(`${API_BASE}/land-reports`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(report)
      });
      if (!response.ok) {
        const error = await response.text();
        throw new Error(error);
      }
      return await response.json();
    },
    async delete(id: string) {
      const response = await fetch(`${API_BASE}/land-reports/${id}`, {
        method: 'DELETE'
      });
      if (!response.ok && response.status !== 404) {
        const error = await response.text();
        throw new Error(error);
      }
    }
  },

  reminders: {
    async findAll(userId: string): Promise<Reminder[]> {
      const response = await fetch(`${API_BASE}/reminders?userId=${userId}`);
      if (!response.ok) throw new Error('Failed to fetch reminders');
      return await response.json();
    },
    async create(reminder: Reminder): Promise<Reminder> {
      const response = await fetch(`${API_BASE}/reminders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(reminder)
      });
      if (!response.ok) {
        const error = await response.text();
        throw new Error(error);
      }
      return await response.json();
    },
    async update(reminder: Reminder): Promise<Reminder> {
      const response = await fetch(`${API_BASE}/reminders/${reminder.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(reminder)
      });
      if (!response.ok) {
        const error = await response.text();
        throw new Error(error);
      }
      return await response.json();
    },
    async delete(id: string) {
      const response = await fetch(`${API_BASE}/reminders/${id}`, {
        method: 'DELETE'
      });
      if (!response.ok) {
        const error = await response.text();
        throw new Error(error);
      }
    }
  },

  posts: {
    async findAll(): Promise<CommunityPost[]> {
      const response = await fetch(`${API_BASE}/posts`);
      if (!response.ok) throw new Error('Failed to fetch posts');
      return await response.json();
    },
    async create(post: CommunityPost): Promise<CommunityPost> {
      const response = await fetch(`${API_BASE}/posts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(post)
      });
      if (!response.ok) {
        const error = await response.text();
        throw new Error(error);
      }
      return await response.json();
    },
    async update(post: CommunityPost): Promise<CommunityPost> {
      const response = await fetch(`${API_BASE}/posts/${post.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(post)
      });
      if (!response.ok) {
        const error = await response.text();
        throw new Error(error);
      }
      return await response.json();
    },
    async delete(id: string) {
      const response = await fetch(`${API_BASE}/posts/${id}`, {
        method: 'DELETE'
      });
      if (!response.ok) {
        const error = await response.text();
        throw new Error(error);
      }
    },
    async like(postId: string, userId: string): Promise<CommunityPost> {
      const response = await fetch(`${API_BASE}/posts/${postId}/like`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId })
      });
      if (!response.ok) {
        const error = await response.text();
        throw new Error(error);
      }
      return await response.json();
    },
    async addComment(postId: string, comment: CommunityComment): Promise<CommunityPost> {
      const response = await fetch(`${API_BASE}/posts/${postId}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(comment)
      });
      if (!response.ok) {
        const error = await response.text();
        throw new Error(error);
      }
      return await response.json();
    }
  },

  resources: {
    async create(resource: ResourceItem): Promise<ResourceItem> {
      const response = await fetch(`${API_BASE}/resources`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(resource)
      });
      if (!response.ok) {
        const error = await response.text();
        throw new Error(error);
      }
      return await response.json();
    },
    async findNearby(lat: number, lng: number, radius = 10000): Promise<ResourceItem[]> {
      const response = await fetch(`${API_BASE}/resources?lat=${lat}&lng=${lng}&radius=${radius}`);
      if (!response.ok) throw new Error('Failed to fetch resources');
      return await response.json();
    },
    async findMine(userId: string): Promise<ResourceItem[]> {
      const response = await fetch(`${API_BASE}/resources?userId=${userId}`);
      if (!response.ok) throw new Error('Failed to fetch my resources');
      return await response.json();
    }
  },

  listings: {
    async create(listing: ProductListing): Promise<ProductListing> {
      const response = await fetch(`${API_BASE}/listings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(listing)
      });
      if (!response.ok) {
        const error = await response.text();
        throw new Error(error);
      }
      return await response.json();
    },
    async findMine(userId: string): Promise<ProductListing[]> {
      const response = await fetch(`${API_BASE}/listings?userId=${userId}`);
      if (!response.ok) throw new Error('Failed to fetch listings');
      return await response.json();
    },
    async findNearby(lat: number, lng: number, radius = 20000, cropName?: string): Promise<ProductListing[]> {
      const url = new URL(`${API_BASE}/listings`, window.location.origin);
      url.searchParams.set('lat', String(lat));
      url.searchParams.set('lng', String(lng));
      url.searchParams.set('radius', String(radius));
      url.searchParams.set('status', 'ACTIVE');
      if (cropName) url.searchParams.set('cropName', cropName);
      const response = await fetch(url.toString().replace(window.location.origin, ''));
      if (!response.ok) throw new Error('Failed to fetch listings');
      return await response.json();
    },
    async update(listing: ProductListing): Promise<ProductListing> {
      const response = await fetch(`${API_BASE}/listings/${listing.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(listing)
      });
      if (!response.ok) {
        const error = await response.text();
        throw new Error(error);
      }
      return await response.json();
    },
    async delete(id: string) {
      const response = await fetch(`${API_BASE}/listings/${id}`, { method: 'DELETE' });
      if (!response.ok) {
        const error = await response.text();
        throw new Error(error);
      }
    }
  },

  landAreas: {
    async findAll(userId: string): Promise<LandArea[]> {
      const response = await fetch(`${API_BASE}/land-areas?userId=${userId}`);
      if (!response.ok) throw new Error('Failed to fetch land areas');
      return await response.json();
    },
    async create(area: LandArea): Promise<LandArea> {
      const response = await fetch(`${API_BASE}/land-areas`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(area)
      });
      if (!response.ok) {
        const error = await response.text();
        throw new Error(error);
      }
      return await response.json();
    },
    async update(area: LandArea): Promise<LandArea> {
      try {
        await fetch(`${API_BASE}/land-areas/${area.id}`, {
          method: 'DELETE'
        });
      } catch {}
      const response = await fetch(`${API_BASE}/land-areas`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(area)
      });
      if (!response.ok) {
        const error = await response.text();
        throw new Error(error);
      }
      return await response.json();
    },
    async delete(id: string) {
      const response = await fetch(`${API_BASE}/land-areas/${id}`, {
        method: 'DELETE'
      });
      if (!response.ok) {
        const error = await response.text();
        throw new Error(error);
      }
    }
  },

  clearAll() {
    localStorage.removeItem('agritech_session_user');
  }
};
