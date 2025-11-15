import axios from "axios";
import { getToken, setToken } from "../auth";

const BASE_URL =
  import.meta.env?.VITE_API_URL ??
  import.meta.env?.REACT_APP_API_URL ??
  "http://localhost:8000";

const apiClient = axios.create({
  baseURL: BASE_URL,
  timeout: 10000,
});

apiClient.interceptors.request.use((config) => {
  const token = getToken();
  if (token) {
    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

function normalizeError(error) {
  if (error?.response) {
    const { status, statusText, data } = error.response;
    const detail = data?.detail || data?.message;
    return `Backend responded with ${status}: ${detail || statusText || "Unknown error"}`;
  }
  if (error?.request) {
    return "No response received from backend";
  }
  return error instanceof Error ? error.message : String(error ?? "Unknown error");
}

function sanitizeSymbol(symbol) {
  return typeof symbol === "string" ? symbol.trim().toUpperCase() : "";
}

function sanitizeHorizon(horizon) {
  const parsed = parseInt(horizon, 10);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return 1;
  }
  return parsed;
}

function generateMockOhlc(symbol, days) {
  const now = Date.now();
  let lastClose = 120 + Math.random() * 20;
  return Array.from({ length: days }, (_, idx) => {
    const date = new Date(now - (days - idx) * 86400000);
    const change = (Math.random() - 0.5) * 4;
    const open = lastClose;
    const close = Math.max(1, open + change);
    const high = Math.max(open, close) + Math.random() * 2;
    const low = Math.min(open, close) - Math.random() * 2;
    const candle = {
      t: date.toISOString(),
      o: Number(open.toFixed(2)),
      h: Number(high.toFixed(2)),
      l: Number(low.toFixed(2)),
      c: Number(close.toFixed(2)),
      v: Number((Math.random() * 1000000).toFixed(0)),
    };
    lastClose = candle.c;
    return candle;
  });
}

function normalizeHistoricalResponse(response, symbol, days) {
  if (!response) {
    return { symbol, candles: generateMockOhlc(symbol, days), placeholder: true };
  }

  if (Array.isArray(response?.candles)) {
    return { symbol, candles: response.candles };
  }

  if (Array.isArray(response?.series)) {
    const candles = response.series.map((point) => ({
      t: point.timestamp || point.t,
      o: point.open ?? point.o ?? point.close ?? point.c,
      h: point.high ?? point.h ?? point.close ?? point.c,
      l: point.low ?? point.l ?? point.close ?? point.c,
      c: point.close ?? point.c ?? point.price,
      v: point.volume ?? point.v ?? 0,
    }));
    return { symbol, candles };
  }

  if (response?.data) {
    const dataset = response.data[symbol] || response.data[symbol.toUpperCase()] || [];
    const candles = dataset.map((point) => ({
      t: point.t || point.timestamp,
      o: point.open ?? point.o ?? point.close ?? point.c,
      h: point.high ?? point.h ?? point.close ?? point.c,
      l: point.low ?? point.l ?? point.close ?? point.c,
      c: point.close ?? point.c ?? point.price,
      v: point.volume ?? point.v ?? 0,
    }));
    return { symbol, candles };
  }

  return { symbol, candles: generateMockOhlc(symbol, days), placeholder: true };
}

function normalizeModelsResponse(data) {
  if (!data) {
    return {
      model: "LightGBM (v1)",
      models: ["LightGBM", "LSTM", "Ensemble"],
      placeholder: true,
    };
  }

  const models =
    data.models ||
    data.availableModels ||
    data.available_models ||
    (data.model ? [data.model] : null);

  return {
    ...data,
    models: Array.isArray(models) && models.length ? models : ["LightGBM", "LSTM", "Ensemble"],
  };
}

export async function postPredict(symbol, horizon = 1, model = null) {
  const safeSymbol = sanitizeSymbol(symbol);
  const safeHorizon = sanitizeHorizon(horizon);

  if (!safeSymbol) {
    return { predictions: [], error: "Symbol is required" };
  }

  try {
    const payload = {
      symbol: safeSymbol,
      horizon: safeHorizon,
    };
    if (model) {
      payload.model = model;
    }

    const { data } = await apiClient.post("/api/predict", payload);

    const predictions = Array.isArray(data?.predictions)
      ? data.predictions
      : data?.prediction !== undefined
      ? [data.prediction]
      : [];

    if (!predictions.length) {
      return {
        ...data,
        predictions: [],
        error: data?.error || "No predictions available",
      };
    }

    return { ...data, predictions, model: data?.model || model || "default" };
  } catch (error) {
    console.warn("postPredict failed", error);
    return { predictions: [], error: normalizeError(error) };
  }
}

export async function getModelInfo() {
  try {
    const { data } = await apiClient.get("/api/model-info");
    return normalizeModelsResponse(data);
  } catch (error) {
    const fallback = normalizeModelsResponse(null);
    const message = normalizeError(error);
    console.warn("getModelInfo failed", error);
    return { ...fallback, error: message };
  }
}

export async function getHistorical(symbol, days = 5) {
  try {
    const { data } = await apiClient.get("/api/history", {
      params: { symbol, days },
    });
    return normalizeHistoricalResponse(data, sanitizeSymbol(symbol), days);
  } catch (error) {
    console.warn("getHistorical failed", error);
    return {
      symbol: sanitizeSymbol(symbol),
      candles: generateMockOhlc(symbol, days),
      placeholder: true,
      error: normalizeError(error),
    };
  }
}

export async function login(email, password) {
  try {
    const { data } = await apiClient.post("/api/login", {
      email,
      password,
    });
    const token = data?.token || data?.access_token;
    if (!token) {
      return { token: null, error: "Login succeeded but no token returned" };
    }
    setToken(token);
    return { token };
  } catch (error) {
    console.warn("login failed", error);
    if (error?.response?.status === 404) {
      const fakeToken = `demo-${Date.now()}`;
      setToken(fakeToken);
      return { token: fakeToken, mocked: true };
    }
    return { token: null, error: normalizeError(error) };
  }
}

export { apiClient, BASE_URL };
