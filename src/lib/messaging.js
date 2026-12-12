import { db, auth } from "./firebase";
import {
  collection,
  doc,
  addDoc,
  updateDoc,
  onSnapshot,
  query,
  orderBy,
  serverTimestamp,
  increment,
  getDocs,
  where,
  getDoc,
} from "firebase/firestore";
import { createNotification } from "./notifications";

const ms = (t) => t?.toMillis?.() || new Date(t || 0).getTime() || 0;
const byRecent = (a, b) => ms(b.lastMessageAt) - ms(a.lastMessageAt);
const toList = (snap) => snap.docs.map((d) => ({ id: d.id, ...d.data() }));

export async function getOrCreateConversation(
  myUid,
  myRole,
  otherUid,
  otherRole,
  options = {},
) {
  // messaging yourself would match every conversation you're in
  if (myUid === otherUid) throw new Error("Cannot message yourself");

  const companyId = options.companyId || null;
  const companyName = options.companyName || "";

  const snap = await getDocs(
    query(collection(db, "conversations"), where("participants", "array-contains", myUid)),
  );
  const existing = snap.docs.find((d) => d.data().participants?.includes(otherUid));
  if (existing) {
    if (companyId && !existing.data().companyId) {
      updateDoc(existing.ref, { companyId, companyName }).catch(() => { });
    }
    return existing.id;
  }

  if (companyId) {
    try {
      const compSnap = await getDocs(
        query(collection(db, "conversations"), where("companyId", "==", companyId)),
      );
      const found = compSnap.docs.find((d) => d.data().participants?.includes(otherUid));
      if (found) return found.id;
    } catch (e) { }
  }

  const payload = {
    participants: [myUid, otherUid],
    participantRoles: { [myUid]: myRole, [otherUid]: otherRole },
    lastMessage: "",
    lastMessageAt: serverTimestamp(),
    unreadCount: { [myUid]: 0, [otherUid]: 0 },
  };
  if (companyId) payload.companyId = companyId;
  if (companyName) payload.companyName = companyName;

  return (await addDoc(collection(db, "conversations"), payload)).id;
}

export function listenToMessages(conversationId, onData) {
  const q = query(
    collection(db, "conversations", conversationId, "messages"),
    orderBy("createdAt", "asc"),
  );
  return onSnapshot(q, (snap) => onData(toList(snap)));
}

export async function sendMessage(conversationId, text, recipientUid) {
  const myUid = auth.currentUser.uid;

  await addDoc(collection(db, "conversations", conversationId, "messages"), {
    senderId: myUid,
    text,
    createdAt: serverTimestamp(),
    read: false,
  });

  const convRef = doc(db, "conversations", conversationId);
  const convData = (await getDoc(convRef)).data() || {};
  // NEW: atomic increment, no read-modify-write of the whole map
  await updateDoc(convRef, {
    lastMessage: text,
    lastMessageAt: serverTimestamp(),
    [`unreadCount.${recipientUid}`]: increment(1),
  });

  let senderName = convData.companyName || "Someone";
  try {
    const userDoc = await getDoc(doc(db, "users", myUid));
    if (userDoc.exists()) {
      const d = userDoc.data();
      senderName =
        `${d.firstName || ""} ${d.lastName || ""}`.trim() ||
        d.name ||
        convData.companyName ||
        "Someone";
    }
  } catch (e) { }

  await createNotification(recipientUid, {
    type: "message",
    title: `${senderName} sent you a message`,
    body: text.length > 60 ? text.slice(0, 60) + "…" : text,
    link: `/dashboard/messages?chat=${conversationId}`,
  });
}

// No orderBy -> no composite index needed; sorted client-side.
export function listenToConversations(uid, onData) {
  const q = query(collection(db, "conversations"), where("participants", "array-contains", uid));
  return onSnapshot(q, (snap) => onData(toList(snap).sort(byRecent)));
}
export function listenToEmployerConversations(uid, companyId, onData) {
  let byUid = [];
  let byCompany = [];

  const emit = () => {
    const map = new Map();
    [...byCompany, ...byUid].forEach((c) => map.set(c.id, c));
    onData([...map.values()].sort(byRecent));
  };

  const listen = (q, set, label) =>
    onSnapshot(
      q,
      (snap) => {
        set(toList(snap));
        emit();
      },
      (err) => console.error(`listenToEmployerConversations ${label}:`, err),
    );

  const unsub1 = listen(
    query(collection(db, "conversations"), where("participants", "array-contains", uid)),
    (l) => (byUid = l),
    "participants",
  );
  const unsub2 = companyId
    ? listen(
      query(collection(db, "conversations"), where("companyId", "==", companyId)),
      (l) => (byCompany = l),
      "companyId",
    )
    : () => { };

  return () => {
    unsub1();
    unsub2();
  };
}

// NEW: writes only my own counter, so it can't clobber the other side's
export async function markConversationRead(conversationId, uid) {
  try {
    await updateDoc(doc(db, "conversations", conversationId), {
      [`unreadCount.${uid}`]: 0,
    });
  } catch (e) {
    console.error("markConversationRead error:", e);
  }
}