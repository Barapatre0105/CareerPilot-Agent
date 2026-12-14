import axiosClient from "../api/axiosClient.js";

export async function listApplications(status = null) {
  const { data } = await axiosClient.get("/applications", {
    params: status ? { status } : {},
  });
  return data;
}

export async function createApplication(payload) {
  const { data } = await axiosClient.post("/applications", payload);
  return data;
}

export async function updateApplication(appId, payload) {
  const { data } = await axiosClient.patch(`/applications/${appId}`, payload);
  return data;
}

export default {
  listApplications,
  createApplication,
  updateApplication,
};
