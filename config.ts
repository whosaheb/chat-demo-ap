
/**
 * Global Configuration for Barta App
 */
export const CONFIG = {
  // Updated to the provided ngrok backend endpoint
  API_BASE_URL: 'http://localhost:8000/api',
  
  // Socket URL also points to the ngrok endpoint
  SOCKET_URL: 'http://localhost:3000', 
  
  APP_NAME: 'Barta',
  TOKEN_KEY: 'barta_access_token',
  REFRESH_TOKEN_KEY: 'barta_refresh_token',
  USER_KEY: 'barta_user'
};
