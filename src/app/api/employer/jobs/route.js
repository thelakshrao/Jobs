import { NextResponse } from "next/server";
import { query } from "@/lib/azureDb";
import { requireUser } from "@/lib/authServer";

export async function GET(req) {
    const user = await requireUser(req);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    try {
        const accRes = await query(
            `SELECT id FROM accounts WHERE firebase_uid = $1 LIMIT 1`,
            [user.uid]
        );
        const accountId = accRes.rows[0]?.id;
        if (!accountId) return NextResponse.json({ companyRole: "Owner", jobs: [], appsByJob: {} });

        const jobsRes = await query(
            `SELECT j.*, c.name AS company_name
       FROM jobs j
       LEFT JOIN companies c ON c.id = j.company_id
       WHERE j.posted_by_account_id = $1 OR c.owner_account_id = $1
       ORDER BY j.created_at DESC`,
            [accountId]
        );

        const normalizeStatus = (s) => {
            const v = (s || "draft").toLowerCase();
            return v.charAt(0).toUpperCase() + v.slice(1);
        };

        const jobs = jobsRes.rows.map((r) => ({
            ...(r.old_data || {}),
            id: r.id,
            title: r.title,
            description: r.description,
            status: normalizeStatus(r.status),
            jobType: r.job_type,
            type: r.job_type,
            location: [r.city, r.country].filter(Boolean).join(", "),
            city: r.city,
            country: r.country,
            salaryMin: r.pay_min,
            salaryMax: r.pay_max,
            salaryUnit: r.pay_unit,
            currencies: r.currency ? [r.currency] : ["INR"],
            skills: r.skills || [],
            companyName: r.company_name || "",
            hiringTrack: r.old_data?.hiringTrack || "professional",
            createdAt: r.created_at,
        }));

        const appsRes = await query(
            `SELECT a.id, a.job_id, a.applicant_id, a.status, a.applied_at
       FROM job_applications a
       INNER JOIN jobs j ON j.id = a.job_id
       LEFT JOIN companies c ON c.id = j.company_id
       WHERE j.posted_by_account_id = $1 OR c.owner_account_id = $1`,
            [accountId]
        );

        const appsByJob = {};
        for (const a of appsRes.rows) {
            if (!appsByJob[a.job_id]) appsByJob[a.job_id] = [];
            appsByJob[a.job_id].push(a);
        }

        return NextResponse.json({ companyRole: "Owner", jobs, appsByJob });
    } catch (err) {
        return NextResponse.json({ error: err.message || "Server error" }, { status: 500 });
    }
}

export async function POST(req) {
    const user = await requireUser(req);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    try {
        const body = await req.json();
        const accRes = await query(
            `SELECT id FROM accounts WHERE firebase_uid = $1 LIMIT 1`,
            [user.uid]
        );
        const accountId = accRes.rows[0]?.id;
        if (!accountId) return NextResponse.json({ error: "Account not found" }, { status: 404 });

        const compRes = await query(
            `SELECT id FROM companies WHERE owner_account_id = $1 LIMIT 1`,
            [accountId]
        );
        const companyId = compRes.rows[0]?.id || null;

        const ins = await query(
            `INSERT INTO jobs (
         company_id, posted_by_account_id, title, description,
         country, city, job_type, pay_min, pay_max, pay_unit,
         currency, skills, status, old_data
       )
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
       RETURNING id`,
            [
                companyId,
                accountId,
                body.title || "",
                body.description || "",
                body.targetCountry || body.country || "",
                body.city || "",
                body.jobType || body.type || "",
                body.salaryMin ? Number(body.salaryMin) : null,
                body.salaryMax ? Number(body.salaryMax) : null,
                body.salaryUnit || "",
                body.currencies?.[0] || "INR",
                Array.isArray(body.skills) ? body.skills : [],
                (body.status || "draft").toLowerCase(),
                JSON.stringify(body),
            ]
        );

        return NextResponse.json({ id: ins.rows[0].id }, { status: 201 });
    } catch (err) {
        return NextResponse.json({ error: err.message || "Server error" }, { status: 500 });
    }
}