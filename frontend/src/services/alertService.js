import axiosClient from "../api/axiosClient.js";

export async function listAlerts() {
  const { data } = await axiosClient.get("/alerts");
  return data;
}

export async function createAlert(payload) {
  const { data } = await axiosClient.post("/alerts", payload);
  return data;
}

export async function updateAlert(alertId, payload = null) {
  const { data } = await axiosClient.patch(`/alerts/${alertId}`, payload ?? undefined);
  return data;
}

export async function deleteAlert(alertId) {
  const { data } = await axiosClient.delete(`/alerts/${alertId}`);
  return data;
}

export default {
  listAlerts,
  createAlert,
  updateAlert,
  deleteAlert,
};
