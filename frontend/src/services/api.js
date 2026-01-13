const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

class ApiService {
  constructor(baseUrl) {
    this.baseUrl = baseUrl;
  }

  async request(endpoint, options = {}) {
    const url = `${this.baseUrl}${endpoint}`;
    const config = {
      headers: {
        'Content-Type': 'application/json',
        ...options.headers
      },
      ...options
    };

    const response = await fetch(url, config);

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.detail || `API error: ${response.status}`);
    }

    return response.json();
  }

  // SOS Alerts
  async createSOSAlert(alert) {
    return this.request('/api/sos', {
      method: 'POST',
      body: JSON.stringify(alert)
    });
  }

  async getSOSAlerts(params = {}) {
    const query = new URLSearchParams(params).toString();
    return this.request(`/api/sos${query ? `?${query}` : ''}`);
  }

  async getSOSAlert(id) {
    return this.request(`/api/sos/${id}`);
  }

  async updateSOSAlert(id, update) {
    return this.request(`/api/sos/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(update)
    });
  }

  // Messages
  async sendMessage(message) {
    return this.request('/api/messages', {
      method: 'POST',
      body: JSON.stringify(message)
    });
  }

  async getMessages(params = {}) {
    const query = new URLSearchParams(params).toString();
    return this.request(`/api/messages${query ? `?${query}` : ''}`);
  }

  // Sync
  async sync(data) {
    return this.request('/api/sync', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  async heartbeat(data = {}) {
    return this.request('/api/sync/heartbeat', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  // Health check
  async health() {
    return this.request('/health');
  }
}

export const api = new ApiService(API_URL);
export default api;
