import axios from 'axios';

const API_BASE = 'http://127.0.0.1:8000/api';

const api = axios.create({
  baseURL: API_BASE,
  headers: {
    'Content-Type': 'application/json',
  },
});

export const AgentAPI = {
  submitGoal: async (goal, source = 'text') => {
    const res = await api.post('/agent/goal', { goal, source });
    return res.data;
  },
  getActiveTask: async () => {
    const res = await api.get('/agent/active');
    return res.data;
  },
  emergencyStop: async () => {
    const res = await api.post('/agent/emergency-stop');
    return res.data;
  },
};

export const TasksAPI = {
  listTasks: async (limit = 20) => {
    const res = await api.get(`/tasks?limit=${limit}`);
    return res.data;
  },
  getTask: async (taskId) => {
    const res = await api.get(`/tasks/${taskId}`);
    return res.data;
  },
  cancelTask: async (taskId) => {
    const res = await api.post(`/tasks/${taskId}/cancel`);
    return res.data;
  },
};

export const ApprovalsAPI = {
  getPending: async () => {
    const res = await api.get('/approvals/pending');
    return res.data;
  },
  decide: async (approvalId, approved, feedback = null) => {
    const res = await api.post('/approvals/decision', {
      approval_id: approvalId,
      approved,
      feedback,
    });
    return res.data;
  },
};

export const MemoryAPI = {
  listMemories: async (category = null) => {
    const url = category ? `/memory?category=${category}` : '/memory';
    const res = await api.get(url);
    return res.data;
  },
  createMemory: async (category, key, value, metadata = {}) => {
    const res = await api.post('/memory', { category, key, value, metadata });
    return res.data;
  },
  deleteMemory: async (id) => {
    const res = await api.delete(`/memory/${id}`);
    return res.data;
  },
  getHistory: async () => {
    const res = await api.get('/memory/history');
    return res.data;
  },
};

export const HealthAPI = {
  getHealth: async () => {
    const res = await api.get('/health');
    return res.data;
  },
  getLLMStatus: async () => {
    const res = await api.get('/health/llm');
    return res.data;
  },
};

export const ToolsAPI = {
  getAppsOverview: async () => {
    const res = await api.get('/tools/apps');
    return res.data;
  },
  launchApp: async (appName) => {
    const res = await api.post('/tools/apps/launch', { app_name: appName });
    return res.data;
  },
  inspectDirectory: async (path = null) => {
    const url = path ? `/tools/files/inspect?path=${encodeURIComponent(path)}` : '/tools/files/inspect';
    const res = await api.get(url);
    return res.data;
  },
  searchFiles: async (query, path = null) => {
    const url = path
      ? `/tools/files/search?query=${encodeURIComponent(query)}&path=${encodeURIComponent(path)}`
      : `/tools/files/search?query=${encodeURIComponent(query)}`;
    const res = await api.get(url);
    return res.data;
  },
};

export const CompanionAPI = {
  getGreeting: async () => {
    const res = await api.get('/companion/greeting');
    return res.data;
  },
  getCheckin: async () => {
    const res = await api.get('/companion/checkin');
    return res.data;
  },
  getHistory: async (limit = 30) => {
    const res = await api.get(`/companion/history?limit=${limit}`);
    return res.data;
  },
  getProfile: async () => {
    const res = await api.get('/companion/profile');
    return res.data;
  },
  streamReply: async (message, { source = 'text', onEvent, signal } = {}) => {
    const res = await fetch(`${API_BASE}/companion/stream`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message, source }),
      signal,
    });
    if (!res.ok || !res.body) {
      throw new Error(`Stream request failed with HTTP ${res.status}`);
    }
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const parts = buffer.split('\n\n');
      buffer = parts.pop() || '';
      for (const part of parts) {
        const line = part.trim();
        if (!line.startsWith('data:')) continue;
        try {
          const event = JSON.parse(line.slice(5).trim());
          if (onEvent) onEvent(event);
        } catch (e) {
          // Ignore malformed keep-alive or partial chunk
        }
      }
    }
  },
};

export const VoiceAPI = {
  getCatalog: async () => {
    const res = await api.get('/voice/catalog');
    return res.data;
  },
  getCurrentVoice: async () => {
    const res = await api.get('/voice/current');
    return res.data;
  },
  selectVoice: async (voiceId) => {
    const res = await api.post('/voice/select', { voice_id: voiceId });
    return res.data;
  },
  synthesizeAudioBlob: async (text, voiceId = null, rate = 1.0, pitch = 1.0) => {
    const res = await api.post(
      '/voice/synthesize',
      { text, voice_id: voiceId, rate, pitch },
      { responseType: 'blob' }
    );
    return res.data;
  },
  previewAudioBlob: async (text, voiceId, rate = 1.0, pitch = 1.0) => {
    const res = await api.post(
      '/voice/preview',
      { text, voice_id: voiceId, rate, pitch },
      { responseType: 'blob' }
    );
    return res.data;
  },
  checkWakeWord: async (text) => {
    const res = await api.post('/voice/wake-check', { text });
    return res.data;
  },
  getOutputMode: async () => {
    const res = await api.get('/voice/output-mode');
    return res.data;
  },
};

export const createWebSocketConnection = (onMessage, onError) => {
  const wsUrl = 'ws://127.0.0.1:8000/ws/tasks';
  let ws = null;
  let isClosedByUser = false;

  const connect = () => {
    ws = new WebSocket(wsUrl);

    ws.onopen = () => {
      console.log('BUGGY Holographic WS connected');
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (onMessage) onMessage(data);
      } catch (e) {
        console.error('Error parsing WS message:', e);
      }
    };

    ws.onerror = (err) => {
      console.warn('BUGGY WS error:', err);
      if (onError) onError(err);
    };

    ws.onclose = () => {
      if (!isClosedByUser) {
        setTimeout(connect, 3000);
      }
    };
  };

  connect();

  return {
    close: () => {
      isClosedByUser = true;
      if (ws) ws.close();
    },
  };
};

export default api;
