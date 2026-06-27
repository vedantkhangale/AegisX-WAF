import { create } from 'zustand';
import { AttackEvent, IPReputation, DashboardStats, ModelMetrics } from '../types';

interface SocketStore {
    // Connection state
    connected: boolean;

    // Data
    events: AttackEvent[];
    topIPs: IPReputation[];
    stats: DashboardStats | null;
    modelMetrics: ModelMetrics[];
    selectedEvent: AttackEvent | null;

    // Actions
    setConnected: (connected: boolean) => void;
    addEvent: (event: AttackEvent) => void;
    setTopIPs: (ips: IPReputation[]) => void;
    setStats: (stats: DashboardStats) => void;
    addModelMetric: (metric: ModelMetrics) => void;
    setSelectedEvent: (event: AttackEvent | null) => void;
    clearEvents: () => void;
}

export const useSocketStore = create<SocketStore>((set) => ({
    connected: false,
    events: [],
    topIPs: [],
    stats: null,
    modelMetrics: [],
    selectedEvent: null,

    setConnected: (connected) => set({ connected }),

    addEvent: (event) =>
        set((state) => ({
            events: [event, ...state.events].slice(0, 100), // Keep last 100
        })),

    setTopIPs: (ips) => set({ topIPs: ips }),

    setStats: (stats) => set({ stats }),

    addModelMetric: (metric) =>
        set((state) => ({
            modelMetrics: [...state.modelMetrics, metric].slice(-20), // Keep last 20
        })),

    setSelectedEvent: (event) => set({ selectedEvent: event }),

    clearEvents: () => set({ events: [], modelMetrics: [] }),
}));

// WebSocket connection state
let ws: WebSocket | null = null;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

// FIX 1: Safely parse headers - backend may send a JSON string OR a plain object
function safeParseHeaders(raw: unknown): Record<string, string> {
    if (!raw) return {};
    if (typeof raw === 'object') return raw as Record<string, string>;
    if (typeof raw === 'string') {
        try {
            return JSON.parse(raw);
        } catch {
            return {};
        }
    }
    return {};
}

export function initializeWebSocket() {
    // FIX 2: Prevent reconnect storm - if already open or connecting, do nothing
    if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) {
        return;
    }

    // FIX 3: Cancel any pending reconnect timer before creating a new connection
    if (reconnectTimer) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
    }

    const store = useSocketStore.getState();

    // FIX 4: Route WebSocket through Nginx on port 80 (not directly to WAF engine on :5000)
    // Nginx proxies /ws -> waf-engine:5000/ws, so this works from any machine on the network.
    // Previously used ws://<host>:5000/ws which bypassed Nginx and failed from external PCs.
    const wsUrl = `ws://${window.location.hostname}/ws`;

    console.log('Connecting to WebSocket:', wsUrl);

    ws = new WebSocket(wsUrl);

    ws.onopen = () => {
        console.log('WebSocket connected');
        store.setConnected(true);
    };

    ws.onmessage = (event) => {
        try {
            const data = JSON.parse(event.data);

            if (data.type === 'new_request') {
                const d = data.data;

                // FIX 5: risk_score guard - backend sends 0.0-1.0 float, but clamp to [0,100]
                // to avoid issues if backend ever sends a pre-multiplied value
                const rawScore: number = typeof d.risk_score === 'number' ? d.risk_score : 0;
                const risk_score = rawScore <= 1
                    ? Math.round(rawScore * 100)
                    : Math.min(100, Math.round(rawScore));

                // Convert backend format to frontend format
                const attackEvent: AttackEvent = {
                    id: d.decision_id?.toString() ?? Date.now().toString(),
                    timestamp: d.timestamp,
                    source_ip: d.source_ip,
                    asn: d.asn ?? 'AS0',
                    country: d.geo_country ?? 'XX',
                    // Use nullish coalescing (??) not OR (||) so a real 0.0 coord isn't replaced
                    geo_lat: d.geo_lat ?? 0,
                    geo_lon: d.geo_lon ?? 0,
                    geo_city: d.geo_city ?? 'Unknown',
                    method: d.method ?? 'GET',
                    uri: d.uri,
                    payload: d.body ?? '',
                    risk_score,
                    ai_confidence: rawScore,
                    // action mapping: backend sends 'BLOCK', 'ALLOW', or 'PENDING'
                    action: d.action === 'BLOCK' ? 'BLOCK' : d.action === 'PENDING' ? 'FLAG' : 'ALLOW',
                    attack_type: d.attack_type,
                    tags: d.attack_type ? [d.attack_type] : [],
                    // Safe headers parse - handles both JSON string and plain object
                    headers: safeParseHeaders(d.headers),
                    full_body: d.full_body
                };

                store.addEvent(attackEvent);

                // Add model metric
                store.addModelMetric({
                    timestamp: d.timestamp,
                    confidence: rawScore,
                    drift_detected: rawScore > 0.9,
                });
            }
        } catch (error) {
            console.error('Error processing WebSocket message:', error);
        }
    };

    ws.onerror = (error) => {
        console.error('WebSocket error:', error);
        store.setConnected(false);
    };

    ws.onclose = () => {
        console.log('WebSocket disconnected, reconnecting in 3s...');
        store.setConnected(false);
        ws = null;

        // Reconnect after 3 seconds - guarded by FIX 2 to prevent storm
        reconnectTimer = setTimeout(() => {
            reconnectTimer = null;
            initializeWebSocket();
        }, 3000);
    };
}

export function closeWebSocket() {
    if (reconnectTimer) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
    }
    if (ws) {
        ws.onclose = null; // Prevent auto-reconnect on intentional close
        ws.close();
        ws = null;
    }
    useSocketStore.getState().setConnected(false);
}
