
import { io, Socket } from 'socket.io-client';
import { CONFIG } from '../config';
import { api } from './api';

class SocketService {
  private socket: Socket | null = null;
  private currentToken: string | null = null;

  connect(token?: string) {
    const authToken = token || localStorage.getItem(CONFIG.TOKEN_KEY);
    
    // Validate token and handle 'null' string issues
    if (!authToken || authToken === 'null' || authToken === 'undefined') {
      console.warn('⚠️ Socket connection aborted: No valid token provided.');
      return;
    }
    
    // If we have an active connection and the token is the same, do nothing
    if (this.socket?.connected && this.currentToken === authToken) {
      return;
    }

    // If token changed or socket exists but is stale, clean up first
    if (this.socket) {
      console.log('🔄 Token changed or socket stale, reconnecting...');
      this.socket.disconnect();
      this.socket.removeAllListeners();
    }

    this.currentToken = authToken;
    const url = CONFIG.SOCKET_URL;
    console.log('🔌 Connecting to Barta Socket at:', url);

    /**
     * Transport configuration for ngrok/proxy:
     * We pass token in 'auth' for the handshake middleware.
     */
    this.socket = io(`${url}/chat`, {
      transports: ['polling', 'websocket'],
      autoConnect: true,
      // Provide token in common formats used by backend middlewares
      auth: { 
        token: authToken,
        Authorization: `Bearer ${authToken}`
      },
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 2000,
      path: '/socket.io',
      // Ensure a fresh connection for the new token
      forceNew: true,
      extraHeaders: {
        'ngrok-skip-browser-warning': 'true'
      }
    });

    this.socket.on('connect', () => {
      console.log('✅ Socket connected successfully. ID:', this.socket?.id);
    });

    this.socket.on('connect_error', async (err) => {
      console.error('⚠️ Socket Connection Error:', err.message);
      
      if (err.message === 'Unauthorized') {
        console.error('❌ Socket auth failed. Attempting token refresh...');
        const newToken = await api.refreshToken();
        if (newToken) {
          console.log('🔄 Token refreshed successfully. Re-establishing socket connection...');
          this.connect(newToken);
        } else {
          console.error('❌ Token refresh failed during socket connection. Session might be expired.');
        }
      }
    });

    this.socket.on('disconnect', (reason) => {
      console.warn('❌ Socket disconnected:', reason);
      if (reason === "io server disconnect") {
        // the disconnection was initiated by the server, you need to reconnect manually
        this.socket?.connect();
      }
    });
  }

  disconnect() {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
      this.currentToken = null;
    }
  }

  on(event: string, callback: (data: any) => void) {
    if (!this.socket) return;
    this.socket.off(event);
    this.socket.on(event, callback);
  }

  off(event: string) {
    if (!this.socket) return;
    this.socket.off(event);
  }

  emit(event: string, data: any) {
    if (!this.socket) return;
    this.socket.emit(event, data);
  }

  get connected() {
    return this.socket?.connected || false;
  }
}

export const socketService = new SocketService();
