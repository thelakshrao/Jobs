import { doc, getDoc, setDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";

export async function saveUser(user, { phone, login } = {}) {
    const ref = doc(db, "users", user.uid);
    const old = (await getDoc(ref)).data() || {};
    const created = user.metadata?.creationTime;
    await setDoc(
        ref,
        {
            name: user.displayName || old.name || "",
            email: user.email || old.email || "",
            ...(phone && { phone: user.phoneNumber || old.phone || "" }),
            createdAt: old.createdAt || (created ? new Date(created) : new Date()).toISOString(),
            ...(login && { lastLoginAt: new Date().toISOString() }),
        },
        { merge: true },
    );
}