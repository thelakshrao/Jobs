#!/usr/bin/env node
/**
 * Backfills missing fields (primarily `createdAt`, as well as `name`, `email`, `phone`)
 * on documents in the Firestore `users` collection.
 *
 * Why this is needed:
 * The admin Applicants list query runs:
 *   query(collection(db, "users"), orderBy("createdAt", "desc"))
 *
 * In Firestore, any document missing the field specified in `orderBy` is excluded
 * from the query results by the Firestore index. Users who signed in via Google or
 * older login flows did not have `createdAt` written to their doc and were excluded.
 *
 * Usage:
 *   node scripts/backfill-user-created-at.mjs              dry run: inspects all users, writes nothing
 *   node scripts/backfill-user-created-at.mjs --confirm    applies backfill updates to Firestore
 */

import fs from "fs";
import path from "path";
import { createRequire } from "module";

const require = createRequire(path.resolve(process.cwd(), "package.json"));

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, "utf-8").split("\n")) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    const [key, ...vals] = t.split("=");
    if (key && !process.env[key]) {
      process.env[key] = vals.join("=").replace(/^["']|["']$/g, "");
    }
  }
}

async function initFirebaseAdmin() {
  const { initializeApp, cert, getApps } = require("firebase-admin/app");
  const { getFirestore } = require("firebase-admin/firestore");
  const { getAuth } = require("firebase-admin/auth");

  if (!getApps().length) {
    const {
      FIREBASE_ADMIN_PROJECT_ID,
      FIREBASE_ADMIN_CLIENT_EMAIL,
      FIREBASE_ADMIN_PRIVATE_KEY,
    } = process.env;

    if (!FIREBASE_ADMIN_PROJECT_ID || !FIREBASE_ADMIN_CLIENT_EMAIL || !FIREBASE_ADMIN_PRIVATE_KEY) {
      throw new Error("Missing FIREBASE_ADMIN_* credentials in .env.local");
    }

    initializeApp({
      credential: cert({
        projectId: FIREBASE_ADMIN_PROJECT_ID,
        clientEmail: FIREBASE_ADMIN_CLIENT_EMAIL,
        privateKey: Buffer.from(FIREBASE_ADMIN_PRIVATE_KEY, "base64").toString("utf8"),
      }),
    });
  }

  return {
    db: getFirestore(),
    auth: getAuth(),
  };
}

async function main() {
  const confirm = process.argv.includes("--confirm");
  loadEnvLocal();
  const { db, auth } = await initFirebaseAdmin();

  console.log("\n=======================================================");
  console.log(confirm ? " Backfill Users: LIVE RUN (writing updates)" : " Backfill Users: DRY RUN (no writes will be made)");
  console.log("=======================================================");

  const snap = await db.collection("users").get();
  console.log(`Total documents in 'users' collection: ${snap.size}`);

  const toUpdate = [];

  for (const doc of snap.docs) {
    const data = doc.data();
    const uid = doc.id;

    // Check if createdAt is missing
    const missingCreatedAt = !data.createdAt;
    const missingName = !data.name;
    const missingEmail = !data.email;
    const missingPhone = data.phone === undefined;

    if (!missingCreatedAt && !missingName && !missingEmail) {
      continue;
    }

    // Try to get auth user to get real creation timestamp and metadata
    let authUser = null;
    try {
      authUser = await auth.getUser(uid);
    } catch {
      // User might only exist in Firestore
    }

    const updates = {};

    if (missingCreatedAt) {
      if (authUser?.metadata?.creationTime) {
        updates.createdAt = new Date(authUser.metadata.creationTime).toISOString();
      } else if (data.lastLoginAt) {
        updates.createdAt = data.lastLoginAt;
      } else {
        updates.createdAt = new Date().toISOString();
      }
    }

    if (missingName && authUser?.displayName) {
      updates.name = authUser.displayName;
    }
    if (missingEmail && authUser?.email) {
      updates.email = authUser.email;
    }
    if (missingPhone && authUser?.phoneNumber) {
      updates.phone = authUser.phoneNumber;
    }

    if (Object.keys(updates).length > 0) {
      toUpdate.push({
        uid,
        name: data.name || updates.name || "(unnamed)",
        email: data.email || updates.email || "(no email)",
        currentCreatedAt: data.createdAt || "(missing)",
        updates,
      });
    }
  }

  console.log(`\nFound ${toUpdate.length} user(s) needing backfill:\n`);

  for (const item of toUpdate) {
    console.log(`- UID: ${item.uid}`);
    console.log(`  Name: ${item.name} | Email: ${item.email}`);
    console.log(`  Current createdAt: ${item.currentCreatedAt}`);
    console.log(`  Updates to apply: ${JSON.stringify(item.updates)}`);
    console.log("");
  }

  if (!confirm) {
    console.log("-------------------------------------------------------");
    console.log("Dry run finished. To apply these updates to Firestore, run:");
    console.log("  node scripts/backfill-user-created-at.mjs --confirm");
    console.log("-------------------------------------------------------\n");
    return;
  }

  console.log("Applying updates to Firestore...");
  const batchSize = 400;
  for (let i = 0; i < toUpdate.length; i += batchSize) {
    const chunk = toUpdate.slice(i, i + batchSize);
    const batch = db.batch();
    for (const item of chunk) {
      const ref = db.collection("users").doc(item.uid);
      batch.set(ref, item.updates, { merge: true });
    }
    await batch.commit();
  }

  console.log(`\nSuccessfully backfilled ${toUpdate.length} user document(s) in Firestore!\n`);
}

main().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
