import axiosClient from "../api/axiosClient.js";

export async function getNotifications() {
  const { data } = await axiosClient.get("/notifications");
  return data;
}

export async function markNotificationRead(notificationId) {
  const { data } = await axiosClient.patch(`/notifications/${notificationId}/read`);
  return data;
}

export default {
  getNotifications,
  markNotificationRead,
};
