import axiosClient from "../api/axiosClient.js";

export async function uploadResume(file) {
  const formData = new FormData();
  formData.append("file", file);
  const { data } = await axiosClient.post("/resume/upload", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data;
}

export async function listResumes() {
  const { data } = await axiosClient.get("/resume");
  return data;
}

export async function activateResume(resumeId) {
  const { data } = await axiosClient.patch(`/resume/${resumeId}/activate`);
  return data;
}

export async function updateResumeSkills(resumeId, skills) {
  const { data } = await axiosClient.patch(`/resume/${resumeId}/skills`, { skills });
  return data;
}

export async function deleteResume(resumeId) {
  const { data } = await axiosClient.delete(`/resume/${resumeId}`);
  return data;
}

export default {
  uploadResume,
  listResumes,
  activateResume,
  updateResumeSkills,
  deleteResume,
};
