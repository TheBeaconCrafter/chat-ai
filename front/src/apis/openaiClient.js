// Client for the backend's OpenAI-compatible API.
//
// By default requests go through a small fetch-based client (fetchClient.js)
// that mirrors the parts of the openai SDK this app uses. Setting
// `"useOpenAISdk": true` in front.json switches back to the official SDK, which
// is then loaded on demand so it never weighs on the default bundle.
import { createFetchClient } from "./fetchClient";
import { getApiKey, getFakeAuthHeaders } from "./authHeaders";
import { backendEndpoint, connectionHeaders } from "./connection.js";
import { e2eeFetch } from "../e2ee/fetch";
import { rateLimitRecordingFetch } from "../utils/rateLimits";

// Every chat request records the gateway's quota headers (utils/rateLimits.js);
// the recorder sits outside the E2EE wrapper, whose answers keep the headers.
const backendFetch = rateLimitRecordingFetch(e2eeFetch);

// Resolve the backend endpoint from config
export function resolveBaseURL() {
  const endpoint = backendEndpoint();
  try {
    // If absolute, parse directly
    return new URL(endpoint).toString();
  } catch {
    // If relative, resolve against current origin
    return new URL(endpoint, window.location.origin).toString();
  }
}

const useOpenAISdk = () => import.meta.env.VITE_USE_OPENAI_SDK === "true";

// The backend authenticates the user through the OIDC proxy, so normally no API
// key is involved. The SDK constructor needs a placeholder key (openai v6
// rejects a null one); its Authorization header is explicitly omitted so that no
// key-like value is ever sent. With `apiKey` in front.json the key is real: the
// SDK then sends it as `Authorization: Bearer <key>`, which direct endpoints
// such as a local SAIA engine accept.
let sdkPromise;
const createSdkClient = (timeout) => {
  if (!sdkPromise) {
    sdkPromise = import("openai").catch((err) => {
      sdkPromise = undefined;
      throw err;
    });
  }
  const client = sdkPromise.then(({ default: OpenAI }) => {
    const apiKey = getApiKey();
    const defaultHeaders = { ...getFakeAuthHeaders(), ...connectionHeaders() };
    if (!apiKey) defaultHeaders.Authorization = null;
    return new OpenAI({
      baseURL: resolveBaseURL(),
      apiKey: apiKey || "not-needed",
      ...(Object.keys(defaultHeaders).length ? { defaultHeaders } : {}),
      dangerouslyAllowBrowser: true,
      timeout,
      // The SDK keeps its own streaming/error handling; the transport wrapper
      // still seals every keyed-model request and decrypts the answer.
      fetch: backendFetch,
    });
  });
  return {
    chat: {
      completions: {
        // `modelLabel` only names the model in the fetch client's cold-start notice
        create: async (params, { modelLabel: _label, ...options } = {}) =>
          (await client).chat.completions.create(params, options),
      },
    },
  };
};

export function createBackendClient(timeout = 20000) {
  return useOpenAISdk()
    ? createSdkClient(timeout)
    : createFetchClient({
        baseURL: resolveBaseURL(),
        timeout,
        fetchImpl: backendFetch,
      });
}
