import { auth } from "./firebase";
import { api } from "@/lib/apiClient";

export async function submitHelpMessage({
  type,
  subject,
  message,
  role,
  email: contactEmail,
  extra = {},
}) {
  const user = auth.currentUser;
  if (!user) throw new Error("You must be signed in to submit this.");

  await api("/api/help", {
    method: "POST",
    body: JSON.stringify({
      type,
      subject,
      message,
      role: role || "unknown",
      email: contactEmail || user.email || "",
      extra,
    }),
  });
}

function pollHelp(url, onData) {
  let active = true;

  const load = async () => {
    try {
      const data = await api(url);
      if (active) onData(Array.isArray(data?.messages) ? data.messages : []);
    } catch {
      if (active) onData([]);
    }
  };

  load();
  const timer = setInterval(load, 15000);

  return () => {
    active = false;
    clearInterval(timer);
  };
}

export function listenToMyHelpMessages(uid, onData) {
  if (!uid) {
    onData([]);
    return () => { };
  }
  return pollHelp("/api/help?mine=true", onData);
}

export function listenToHelpMessages(type, onData) {
  const qs = type ? `?type=${encodeURIComponent(type)}` : "";
  return pollHelp(`/api/help${qs}`, onData);
}

export async function markHelpMessageStatus(id, status) {
  await api(`/api/help/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
}

export async function replyToHelpMessage(id, replyText, adminName) {
  await api(`/api/help/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify({
      reply: replyText,
      repliedBy: adminName || "Support Team",
    }),
  });
}