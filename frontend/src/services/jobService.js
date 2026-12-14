import axiosClient from "../api/axiosClient.js";

export async function searchJobs(payload) {
  const { data } = await axiosClient.post("/jobs/search", payload);
  return data;
}

export async function listJobs(page = 1, size = 20) {
  const { data } = await axiosClient.get("/jobs", { params: { page, size } });
  return data;
}

export async function matchJobs(jobIds, resumeId = null) {
  const { data } = await axiosClient.post("/jobs/match", {
    job_ids: jobIds,
    ...(resumeId ? { resume_id: resumeId } : {}),
  });
  return data;
}

export async function saveJob(jobId) {
  const { data } = await axiosClient.post("/jobs/save", { job_id: jobId });
  return data;
}

export async function unsaveJob(jobId) {
  const { data } = await axiosClient.delete("/jobs/save", {
    params: { job_id: jobId },
  });
  return data;
}

export async function getSavedJobs() {
  const { data } = await axiosClient.get("/jobs/saved");
  return data;
}

export default {
  searchJobs,
  listJobs,
  matchJobs,
  saveJob,
  unsaveJob,
  getSavedJobs,
};
