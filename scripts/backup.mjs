import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { initializeApp, cert } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

initializeApp({ credential: cert(JSON.parse(readFileSync("serviceAccountKey.json", "utf8"))) });
const db = getFirestore();

const day = new Date().toISOString().slice(0, 10);
const dir = `backup/${day}`;
mkdirSync(dir, { recursive: true });

const clean = (v) =>
    v && typeof v.toDate === "function" ? v.toDate().toISOString()
        : Array.isArray(v) ? v.map(clean)
            : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, clean(x)]))
                : v;

async function readRef(ref) {
    const snap = await ref.get();
    const out = { _id: ref.id, ...(snap.exists ? clean(snap.data()) : { _emptyParent: true }) };
    for (const sub of await ref.listCollections()) {
        out[`__sub_${sub.id}`] = await Promise.all((await sub.listDocuments()).map(readRef));
    }
    return out;
}

const counts = {};
for (const col of await db.listCollections()) {
    const docs = await Promise.all((await col.listDocuments()).map(readRef));
    writeFileSync(`${dir}/${col.id}.json`, JSON.stringify(docs, null, 2));
    counts[col.id] = docs.length;
}
console.table(counts);
console.log(`Saved in ${dir}`);