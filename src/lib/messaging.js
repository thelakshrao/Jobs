import { api } from "@/lib/apiClient";

export async function getOrCreateConversation(
  myUid,
  myRole,
  otherUid,
  otherRole,
  options = {}
) {
  if (myUid === otherUid) throw new Error("Cannot message yourself");

  const data = await api("/api/messages/conversations", {
    method: "POST",
    body: JSON.stringify({
      myRole,
      otherUid,
      otherRole,
      companyId: options.companyId || null,
      companyName: options.companyName || "",
    }),
  });
  return data.id;
}

export function listenToMessages(conversationId, onData) {
  if (!conversationId) {
    onData([]);
    return () => { };
  }
  let active = true;

  const load = async () => {
    try {
      const data = await api(
        `/api/messages?conversationId=${encodeURIComponent(conversationId)}`
      );
      if (active) onData(Array.isArray(data?.messages) ? data.messages : []);
    } catch {
      if (active) onData([]);
    }
  };

  load();
  const timer = setInterval(load, 5000);
  return () => {
    active = false;
    clearInterval(timer);
  };
}

export async function sendMessage(conversationId, text, recipientUid) {
  await api("/api/messages", {
    method: "POST",
    body: JSON.stringify({ conversationId, text, recipientUid }),
  });
}

export function listenToConversations(uid, onData) {
  if (!uid) {
    onData([]);
    return () => { };
  }
  let active = true;

  const load = async () => {
    try {
      const data = await api("/api/messages/conversations");
      if (active) onData(Array.isArray(data?.conversations) ? data.conversations : []);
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

export function listenToEmployerConversations(uid, companyId, onData) {
  if (!uid) {
    onData([]);
    return () => { };
  }
  let active = true;
  const qs = companyId
    ? `?scope=employer&companyId=${encodeURIComponent(companyId)}`
    : "?scope=employer";

  const load = async () => {
    try {
      const data = await api(`/api/messages/conversations${qs}`);
      if (active) onData(Array.isArray(data?.conversations) ? data.conversations : []);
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

export async function markConversationRead(conversationId) {
  try {
    await api(`/api/messages/conversations/${encodeURIComponent(conversationId)}`, {
      method: "PATCH",
      body: JSON.stringify({ markRead: true }),
    });
  } catch (e) {
    console.error("markConversationRead error:", e);
  }
}