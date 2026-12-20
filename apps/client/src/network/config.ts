// Client Configuration

/// <reference types="vite/client" />

const isProduction = import.meta.env.PROD;
const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
const host = window.location.hostname;
const port = window.location.port || (protocol === "wss:" ? "443" : "80");

export const config = {
  serverUrl: `${protocol}//${host}:${port}`,
  apiUrl: `${window.location.protocol}//${window.location.host}/api/v1`,
  isProduction,
  debug: !isProduction,
  maxFps: 60,
  renderScale: 1,
  assetBaseUrl: "/assets/",
};
