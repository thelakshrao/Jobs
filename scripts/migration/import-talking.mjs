import pg from "pg";
import fs from "node:fs";
import { initializeApp, cert } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

const COMMIT = process.argv.includes("--commit");
const key = JSON.parse(
    fs.readFileSync(process.env.FIREBASE_SERVICE_ACCOUNT_PATH || "./service-account.json", "utf8")
);
initializeApp({ credential: cert(key) });
const db = getFirestore();

const clean = (v) => (typeof v === "string" ? v.trim() || null : v ?? null);
const toDate = (v) => {
    if (!v) return null;
    const d = v.toDate ? v.toDate() : new Date(v);
    return isNaN(d) ? null : d;
};

const client = new pg.Client({
    host: process.env.AZURE_PG_HOST,
    user: process.env.AZURE_PG_USER,
    password: process.env.AZURE_PG_PASSWORD,
    database: process.env.AZURE_PG_DATABASE,
    port: 5432,
    ssl: { rejectUnauthorized: false },
});
await client.connect();

// ---- lookups from Azure ----
const accountId = new Map(); // firebase uid -> account id
for (const r of (await client.query("select id, firebase_uid from accounts")).rows) accountId.set(r.firebase_uid, r.id);
const isApplicant = new Set((await client.query("select account_id from applicants")).rows.map((r) => r.account_id));
const isEmployer = new Set((await client.query("select account_id from employers")).rows.map((r) => r.account_id));
const isAdmin = new Set((await client.query("select account_id from admin_team")).rows.map((r) => r.account_id));
const companyByOld = new Map();
for (const r of (await client.query("select id, old_firebase_id from companies")).rows) companyByOld.set(r.old_firebase_id, r.id);
const companyOfEmployer = new Map();
for (const r of (await client.query("select employer_id, company_id from company_team order by joined_at desc")).rows)
    companyOfEmployer.set(r.employer_id, r.company_id);
const jobByOld = new Map();
for (const r of (await client.query("select id, old_firebase_id from jobs")).rows) jobByOld.set(r.old_firebase_id, r.id);
const findJob = (id) => (id ? jobByOld.get(id) ?? jobByOld.get(`project_${id}`) ?? null : null);

// ---- read Firestore ----
const conversations = (await db.collection("conversations").get()).docs;
const helps = (await db.collection("helpMessages").get()).docs;
const notifDocs = (await db.collectionGroup("items").get()).docs.filter((d) => d.ref.path.startsWith("notifications/"));

const skipped = { chats: [], messages: [], notifications: [], help: [] };

// ---- chats ----
const chatRows = [];
const chatRoles = new Map(); // old chat id -> participantRoles
const messageRows = [];
for (const c of conversations) {
    const d = c.data();
    const roles = d.participantRoles || {};
    chatRoles.set(c.id, roles);
    const employerUid = Object.keys(roles).find((u) => roles[u] === "employer");
    const applicantUid = Object.keys(roles).find((u) => roles[u] === "applicant");
    const applicantId = accountId.get(applicantUid);
    const employerId = accountId.get(employerUid);
    if (!applicantId || !isApplicant.has(applicantId) || !employerId || !isEmployer.has(employerId)) {
        skipped.chats.push(`${c.id} employer:${!!employerId && isEmployer.has(employerId)} applicant:${!!applicantId && isApplicant.has(applicantId)}`);
        continue;
    }
    chatRows.push({
        old_id: c.id, applicant_id: applicantId, employer_id: employerId,
        company_id: companyByOld.get(clean(d.companyId)) ?? companyOfEmployer.get(employerId) ?? null,
        job_id: findJob(clean(d.jobId)),
        last_message: clean(d.lastMessage), last_message_at: toDate(d.lastMessageAt),
        unread_applicant: Number(d.unreadCount?.[applicantUid] ?? 0),
        unread_employer: Number(d.unreadCount?.[employerUid] ?? 0),
    });
    const msgs = await c.ref.collection("messages").get();
    for (const m of msgs.docs) {
        const md = m.data();
        const side = roles[md.senderId];
        if (side !== "applicant" && side !== "employer") { skipped.messages.push(`${c.id}/${m.id}`); continue; }
        messageRows.push({
            old_id: m.id, chat_old: c.id, sender_account_id: accountId.get(md.senderId) ?? null,
            sender_side: side, body: clean(md.text), is_read: md.read === true,
            created_at: toDate(md.createdAt) ?? new Date(),
        });
    }
}

// ---- notifications ----
const notifRows = [];
const sideCount = {};
for (const n of notifDocs) {
    const uid = n.ref.parent.parent.id;
    const d = n.data();
    const acc = accountId.get(uid);
    if (!acc) { skipped.notifications.push(`${uid}/${n.id}`); continue; }
    const link = clean(d.link) || "";
    const chatOld = (link.match(/chat=([^&]+)/) || [])[1];
    let side = chatOld ? chatRoles.get(chatOld)?.[uid] : null;
    if (!side) side = link.startsWith("/employer") ? "employer" : link.startsWith("/admin") ? "admin" : null;
    if (!side) {
        const has = [isApplicant.has(acc) && "applicant", isEmployer.has(acc) && "employer", isAdmin.has(acc) && "admin"].filter(Boolean);
        side = has.length === 1 ? has[0] : "applicant";
    }
    sideCount[side] = (sideCount[side] || 0) + 1;
    notifRows.push({
        old_id: `${uid}_${n.id}`, recipient: acc, side, type: clean(d.type), title: clean(d.title),
        body: clean(d.body), link: clean(d.link), is_read: d.read === true,
        created_at: toDate(d.createdAt) ?? new Date(),
    });
}

// ---- help requests ----
const helpRows = [];
const replyRows = [];
for (const h of helps) {
    const d = h.data();
    const acc = accountId.get(clean(d.uid));
    let side = d.role === "employer" || d.role === "applicant" ? d.role : null;
    if (!side && acc) side = isEmployer.has(acc) && !isApplicant.has(acc) ? "employer" : "applicant";
    if (!side) { skipped.help.push(h.id); continue; }
    const kind = ["query", "feedback", "meeting_request"].includes(d.type) ? d.type : "query";
    const reply = clean(d.reply);
    let status = String(d.status || "").toLowerCase();
    status = status === "in_progress" ? "in_progress" : status === "resolved" || status === "closed" || reply ? "resolved" : "new";
    helpRows.push({
        old_id: h.id, side, kind, sender: acc ?? null,
        company_id: side === "employer" && acc ? companyOfEmployer.get(acc) ?? null : null,
        subject: clean(d.subject), message: clean(d.message),
        rating: Number.isFinite(Number(d.rating)) && d.rating !== "" && d.rating != null ? Number(d.rating) : null,
        preferred_time: toDate(d.preferredTime), meeting_link: clean(d.meetingLink),
        status, old_data: JSON.stringify(d),
        created_at: toDate(d.createdAt) ?? new Date(), updated_at: toDate(d.repliedAt) ?? toDate(d.createdAt) ?? new Date(),
    });
    if (reply) {
        replyRows.push({
            old_id: `reply_${h.id}`, help_old: h.id, by: accountId.get(clean(d.repliedBy)) ?? null,
            body: reply, created_at: toDate(d.repliedAt) ?? new Date(),
        });
    }
}

console.log(COMMIT ? "MODE: COMMIT (writing)" : "MODE: DRY RUN (nothing is written)");
console.log({
    chats: `${chatRows.length} of ${conversations.length}`,
    chat_messages: messageRows.length,
    notifications: `${notifRows.length} of ${notifDocs.length}`,
    help_requests: `${helpRows.length} of ${helps.length}`,
    help_request_replies: replyRows.length,
});
console.log("Notifications by side:", sideCount);
console.log("Skipped:", skipped);

if (!COMMIT) {
    console.log("\nDry run finished. If the numbers look right, run again with --commit.");
    await client.end();
    process.exit(0);
}

try {
    await client.query("begin");
    const chatId = new Map();
    for (const r of chatRows) {
        const res = await client.query(
            `insert into chats (applicant_id,employer_id,company_id,job_id,last_message,last_message_at,unread_applicant,unread_employer,old_firebase_id)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       on conflict (old_firebase_id) do update set last_message=excluded.last_message,
         last_message_at=excluded.last_message_at, unread_applicant=excluded.unread_applicant,
         unread_employer=excluded.unread_employer, company_id=excluded.company_id, job_id=excluded.job_id
       returning id`,
            [r.applicant_id, r.employer_id, r.company_id, r.job_id, r.last_message, r.last_message_at,
            r.unread_applicant, r.unread_employer, r.old_id]
        );
        chatId.set(r.old_id, res.rows[0].id);
    }
    for (const m of messageRows) {
        const cid = chatId.get(m.chat_old);
        if (!cid) continue;
        await client.query(
            `insert into chat_messages (chat_id,sender_account_id,sender_side,body,is_read,created_at,old_firebase_id)
       values ($1,$2,$3,$4,$5,$6,$7)
       on conflict (old_firebase_id) do update set body=excluded.body, is_read=excluded.is_read`,
            [cid, m.sender_account_id, m.sender_side, m.body, m.is_read, m.created_at, m.old_id]
        );
    }
    for (const n of notifRows) {
        await client.query(
            `insert into notifications (recipient_account_id,recipient_side,type,title,body,link,is_read,created_at,old_firebase_id)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       on conflict (old_firebase_id) do update set is_read=excluded.is_read, title=excluded.title, body=excluded.body`,
            [n.recipient, n.side, n.type, n.title, n.body, n.link, n.is_read, n.created_at, n.old_id]
        );
    }
    const helpId = new Map();
    for (const h of helpRows) {
        const res = await client.query(
            `insert into help_requests (side,kind,sent_by_account_id,company_id,subject,message,rating,preferred_time,meeting_link,status,old_firebase_id,old_data,created_at,updated_at)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
       on conflict (old_firebase_id) do update set status=excluded.status, subject=excluded.subject,
         message=excluded.message, company_id=excluded.company_id, old_data=excluded.old_data
       returning id`,
            [h.side, h.kind, h.sender, h.company_id, h.subject, h.message, h.rating, h.preferred_time,
            h.meeting_link, h.status, h.old_id, h.old_data, h.created_at, h.updated_at]
        );
        helpId.set(h.old_id, res.rows[0].id);
    }
    for (const r of replyRows) {
        await client.query(
            `insert into help_request_replies (help_request_id,written_by_account_id,written_by_side,body,created_at,old_firebase_id)
       values ($1,$2,'admin',$3,$4,$5)
       on conflict (old_firebase_id) do update set body=excluded.body`,
            [helpId.get(r.help_old), r.by, r.body, r.created_at, r.old_id]
        );
    }
    await client.query("commit");
    for (const t of ["chats", "chat_messages", "notifications", "help_requests", "help_request_replies"]) {
        const c = await client.query(`select count(*) from ${t}`);
        console.log(t, c.rows[0].count);
    }
    console.log("Import finished");
} catch (err) {
    await client.query("rollback");
    console.error("Import failed, nothing was saved:", err.message);
} finally {
    await client.end();
    process.exit(0);
}