
export default {
  server: {
    port: 3000,
    proxy: {
      // Proxy standard API requests
      '/api': {
        target: 'https://nonglutenous-superactive-mitzie.ngrok-free.dev',
        changeOrigin: true,
        secure: false,
      },
      // Proxy Socket.io connections
      '/socket.io': {
        target: 'https://nonglutenous-superactive-mitzie.ngrok-free.dev',
        ws: true,
        changeOrigin: true,
        secure: false,
      },
    },
  },
};
