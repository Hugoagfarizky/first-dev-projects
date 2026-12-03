import { previewStore } from "./previewStore.js";

export class ApiError extends Error {
  constructor(message, { status = 0, code = "NETWORK_ERROR", details = [] } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = Array.isArray(details) ? details : [];
  }
}

const API_ROOT = "/api/v1/tasks";
const MAX_LOGS = 20;

let apiMode = new URLSearchParams(window.location.search).get("preview") === "1"
  ? "preview"
  : "live";
let hasConfirmedLiveApi = false;

const requestLogs = [];
const logListeners = new Set();

function recordLog(entry) {
  requestLogs.unshift({
    id: `${Date.now()}-${Math.random().toString(16).slice(2, 6)}`,
    timestamp: new Date().toLocaleTimeString("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    }),
    ...entry,
  });
  if (requestLogs.length > MAX_LOGS) {
    requestLogs.length = MAX_LOGS;
  }
  for (const listener of logListeners) {
    listener(getRequestLogs());
  }
}

export function subscribeRequestLog(listener) {
  logListeners.add(listener);
  return () => logListeners.delete(listener);
}

export function getRequestLogs() {
  return [...requestLogs];
}

export function getApiMode() {
  return apiMode;
}

export function isPreviewMode() {
  return apiMode === "preview";
}

export function enablePreviewMode() {
  apiMode = "preview";
}

export function resetPreviewData() {
  const seeded = previewStore.resetSeed();
  recordLog({
    method: "POST",
    path: "preview://seed-reset",
    status: 200,
    durationMs: 1,
    mode: "preview",
  });
  return seeded;
}

function shouldFallbackToPreview({ status, contentType, isNetworkError }) {
  if (hasConfirmedLiveApi) return false;
  if (isNetworkError) return true;
  const isJson = contentType.includes("application/json");
  if (!isJson && (status === 404 || status === 405 || status === 0)) {
    return true;
  }
  return false;
}

function runPreview(method, path, body) {
  const started = performance.now();
  try {
    let result = null;
    if (path === "/api/health") {
      result = previewStore.health();
    } else if (path === API_ROOT || path.startsWith(`${API_ROOT}?`)) {
      if (method === "POST") {
        result = previewStore.createTask(body);
      } else {
        const queryIndex = path.indexOf("?");
        const search = new URLSearchParams(queryIndex >= 0 ? path.slice(queryIndex + 1) : "");
        result = previewStore.listTasks(Object.fromEntries(search.entries()));
      }
    } else if (path.startsWith(`${API_ROOT}/`)) {
      const id = decodeURIComponent(path.slice(API_ROOT.length + 1));
      if (method === "GET") result = previewStore.getTask(id);
      else if (method === "PATCH") result = previewStore.updateTask(id, body);
      else if (method === "DELETE") result = previewStore.deleteTask(id);
    }

    const status = method === "POST" ? 201 : method === "DELETE" ? 204 : 200;
    recordLog({
      method,
      path,
      status,
      durationMs: Math.max(1, Math.round(performance.now() - started)),
      mode: "preview",
    });
    return result;
  } catch (error) {
    recordLog({
      method,
      path,
      status: error instanceof ApiError ? error.status || 400 : 500,
      durationMs: Math.max(1, Math.round(performance.now() - started)),
      mode: "preview",
    });
    throw error;
  }
}

async function request(path, { method = "GET", body, signal, allowPreviewFallback = true } = {}) {
  if (apiMode === "preview") {
    return runPreview(method, path, body);
  }

  const started = performance.now();
  let response;
  try {
    response = await fetch(path, {
      method,
      headers: body === undefined ? {} : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
      cache: "no-store",
    });
  } catch (error) {
    if (error?.name === "AbortError") throw error;

    if (allowPreviewFallback && shouldFallbackToPreview({ isNetworkError: true })) {
      apiMode = "preview";
      return runPreview(method, path, body);
    }

    recordLog({
      method,
      path,
      status: 0,
      durationMs: Math.round(performance.now() - started),
      mode: "live",
    });
    throw new ApiError(
      "Tidak dapat terhubung ke server TaskFlow. Pastikan server berjalan lalu coba lagi.",
      { code: "NETWORK_ERROR" },
    );
  }

  const contentType = response.headers.get("content-type") || "";
  let payload = null;
  if (response.status !== 204) {
    const text = await response.text();
    if (text) {
      try {
        payload = JSON.parse(text);
      } catch {
        payload = null;
      }
    }
  }

  if (
    !response.ok &&
    allowPreviewFallback &&
    shouldFallbackToPreview({ status: response.status, contentType, isNetworkError: false })
  ) {
    apiMode = "preview";
    return runPreview(method, path, body);
  }

  recordLog({
    method,
    path,
    status: response.status,
    durationMs: Math.max(1, Math.round(performance.now() - started)),
    mode: "live",
  });

  if (!response.ok) {
    const apiError = payload?.error;
    throw new ApiError(apiError?.message || `Server mengembalikan status ${response.status}.`, {
      status: response.status,
      code: apiError?.code || "REQUEST_FAILED",
      details: apiError?.details,
    });
  }

  hasConfirmedLiveApi = true;
  return payload;
}

export async function tryConnectLiveApi(signal) {
  const previousMode = apiMode;
  apiMode = "live";
  try {
    const result = await request("/api/health", {
      signal,
      allowPreviewFallback: false,
    });
    if (result?.data?.database === "connected") {
      hasConfirmedLiveApi = true;
      return true;
    }
    apiMode = previousMode;
    return false;
  } catch (error) {
    if (error?.name === "AbortError") {
      apiMode = previousMode;
      throw error;
    }
    apiMode = previousMode;
    return false;
  }
}

export const api = {
  listTasks(params = {}, signal) {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value === undefined || value === null || value === "") continue;
      search.set(key, String(value));
    }
    const query = search.toString();
    return request(query ? `${API_ROOT}?${query}` : API_ROOT, { signal });
  },

  getTask(id, signal) {
    return request(`${API_ROOT}/${encodeURIComponent(id)}`, { signal });
  },

  createTask(task) {
    return request(API_ROOT, { method: "POST", body: task });
  },

  updateTask(id, changes) {
    return request(`${API_ROOT}/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: changes,
    });
  },

  deleteTask(id) {
    return request(`${API_ROOT}/${encodeURIComponent(id)}`, { method: "DELETE" });
  },

  health(signal) {
    return request("/api/health", { signal });
  },
};
