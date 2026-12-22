import { messaging, VAPID_KEY, auth } from "./firebase";
import { getToken, onMessage } from "firebase/messaging";
import { api } from "@/lib/apiClient";

export async function requestNotificationPermission() {
  if (!messaging) return false;
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return false;
  try {
    const token = await getToken(messaging, { vapidKey: VAPID_KEY });
    const user = auth.currentUser;
    if (user && token) {
      await api("/api/profile", {
        method: "PATCH",
        body: JSON.stringify({ fcmToken: token }),
      }).catch(() => { });
    }
    return true;
  } catch (err) {
    console.error("FCM token error:", err);
    return false;
  }
}

export function onForegroundMessage(callback) {
  if (!messaging) return () => { };
  return onMessage(messaging, (payload) => {
    callback(payload);
  });
}

export function listenToUnreadCount(uid, onCount) {
  if (!uid) {
    onCount(0);
    return () => { };
  }
  let active = true;

  const load = async () => {
    try {
      const data = await api("/api/notifications/unread");
      if (active) {
        const list = Array.isArray(data?.notifications) ? data.notifications : [];
        onCount(list.reduce((sum, n) => sum + (n.unread || 1), 0));
      }
    } catch {
      if (active) onCount(0);
    }
  };

  load();
  const timer = setInterval(load, 20000);
  return () => {
    active = false;
    clearInterval(timer);
  };
}

export function listenToNotifications(uid, onData) {
  if (!uid) {
    onData([]);
    return () => { };
  }
  let active = true;

  const load = async () => {
    try {
      const data = await api("/api/notifications");
      if (active) onData(Array.isArray(data?.notifications) ? data.notifications : []);
    } catch {
      if (active) onData([]);
    }
  };

  load();
  const timer = setInterval(load, 20000);
  return () => {
    active = false;
    clearInterval(timer);
  };
}

export async function markNotificationRead(_uid, notifId) {
  await api("/api/notifications", {
    method: "PATCH",
    body: JSON.stringify({ id: notifId }),
  });
}

export async function markAllNotificationsRead() {
  await api("/api/notifications", {
    method: "PATCH",
    body: JSON.stringify({ all: true }),
  });
}

export async function createNotification(recipientUid, { type, title, body, link }) {
  await api("/api/notifications", {
    method: "POST",
    body: JSON.stringify({ recipientUid, type, title, body, link }),
  }).catch(() => { });
}