// Gets available models data from the server
import { authHeaders } from "./authHeaders";
import { modelsEndpoint } from "./connection.js";

export async function getModelsData() {
  try {
    const response = await fetch(modelsEndpoint(), {
      headers: authHeaders(),
    });
    // If failed, return response with error
    if (!response.ok) {
      return response;
    }
    // Extract model data from response
    const { data: modelsData } = await response.json();
    // Enrich model data with names if not present
    const enrichedModelsData = modelsData.map((model) => ({
      ...model,
      name: model.name || model.id,
    }));
    return enrichedModelsData;
  } catch (error) {
    console.error("Failed to load models data", error);
    return []
  }
}
