import axiosClient from "../api/axiosClient.js";

// Legacy-compatible endpoints
export async function getProfile() {
  const { data } = await axiosClient.get("/profile");
  return data;
}

export async function updateProfile(payload) {
  const { data } = await axiosClient.put("/profile", payload);
  return data;
}

// Comprehensive My Profile endpoints
export async function getMyProfile() {
  const { data } = await axiosClient.get("/profile/me");
  return data;
}

export async function updateMyProfile(payload) {
  const { data } = await axiosClient.put("/profile/me", payload);
  return data;
}

export async function getCompletion() {
  const { data } = await axiosClient.get("/profile/completion");
  return data;
}

export async function generateSummary() {
  const { data } = await axiosClient.post("/profile/summary/generate");
  return data;
}

// Resume endpoints
export async function uploadProfileResume(file) {
  const formData = new FormData();
  formData.append("file", file);
  const { data } = await axiosClient.post("/profile/resume", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data;
}

export async function applyParsedResume(resumeId, payload) {
  const { data } = await axiosClient.post(
    `/profile/resume/${resumeId}/apply-parsed`,
    payload
  );
  return data;
}

export async function deleteProfileResume(resumeId = null) {
  const url = resumeId ? `/profile/resume/${resumeId}` : "/profile/resume";
  const { data } = await axiosClient.delete(url);
  return data;
}

// Profile photo endpoints
export async function uploadProfilePhoto(file, onUploadProgress) {
  const formData = new FormData();
  formData.append("file", file);
  const { data } = await axiosClient.post("/profile/photo", formData, {
    headers: { "Content-Type": "multipart/form-data" },
    onUploadProgress: (progressEvent) => {
      if (onUploadProgress && progressEvent.total) {
        const pct = Math.min(
          100,
          Math.round((progressEvent.loaded * 100) / progressEvent.total)
        );
        onUploadProgress(pct);
      }
    },
  });
  return data;
}

export async function fetchProfilePhotoBlobUrl() {
  const response = await axiosClient.get("/profile/photo", {
    responseType: "blob",
  });
  return window.URL.createObjectURL(response.data);
}

export async function deleteProfilePhoto() {
  const { data } = await axiosClient.delete("/profile/photo");
  return data;
}

export async function downloadProfileResume(resumeId = null, fallbackFilename = "resume.pdf") {
  const url = resumeId
    ? `/profile/resume/${resumeId}/download`
    : "/profile/resume/download";
  const response = await axiosClient.get(url, { responseType: "blob" });

  let filename = fallbackFilename;
  const disposition = response.headers?.["content-disposition"];
  if (disposition) {
    const match = disposition.match(/filename\*?=(?:UTF-8'')?["']?([^"';]+)["']?/i);
    if (match?.[1]) {
      filename = decodeURIComponent(match[1]);
    }
  }

  const blobUrl = window.URL.createObjectURL(new Blob([response.data]));
  const link = document.createElement("a");
  link.href = blobUrl;
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(blobUrl);
}

// Key skills
export async function getSkillSuggestions(q = "") {
  const { data } = await axiosClient.get("/profile/skills/suggestions", {
    params: { q },
  });
  return data;
}

export async function addSkills(skills) {
  const { data } = await axiosClient.post("/profile/skills", { skills });
  return data;
}

export async function updateSkill(skillId, name) {
  const { data } = await axiosClient.put(`/profile/skills/${skillId}`, { name });
  return data;
}

export async function deleteSkill(skillId) {
  const { data } = await axiosClient.delete(`/profile/skills/${skillId}`);
  return data;
}

// Generic CRUD helpers for one-to-many sections
export async function createSectionItem(sectionPath, payload) {
  const { data } = await axiosClient.post(`/profile/${sectionPath}`, payload);
  return data;
}

export async function updateSectionItem(sectionPath, itemId, payload) {
  const { data } = await axiosClient.put(
    `/profile/${sectionPath}/${itemId}`,
    payload
  );
  return data;
}

export async function deleteSectionItem(sectionPath, itemId) {
  const { data } = await axiosClient.delete(`/profile/${sectionPath}/${itemId}`);
  return data;
}

// One-to-one sections
export async function getCareerPreferences() {
  const { data } = await axiosClient.get("/profile/career-preferences");
  return data;
}

export async function createCareerPreferences(payload) {
  const { data } = await axiosClient.post("/profile/career-preferences", payload);
  return data;
}

export async function upsertCareerPreferences(payload) {
  const { data } = await axiosClient.put("/profile/career-preferences", payload);
  return data;
}

export async function upsertPersonalDetails(payload) {
  const { data } = await axiosClient.put("/profile/personal-details", payload);
  return data;
}

export default {
  getProfile,
  updateProfile,
  getMyProfile,
  updateMyProfile,
  getCompletion,
  generateSummary,
  uploadProfileResume,
  applyParsedResume,
  deleteProfileResume,
  uploadProfilePhoto,
  fetchProfilePhotoBlobUrl,
  deleteProfilePhoto,
  downloadProfileResume,
  getSkillSuggestions,
  addSkills,
  updateSkill,
  deleteSkill,
  createSectionItem,
  updateSectionItem,
  deleteSectionItem,
  getCareerPreferences,
  createCareerPreferences,
  upsertCareerPreferences,
  upsertPersonalDetails,
};
