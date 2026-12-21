// Turns Azure rows back into the shape the pages already expect from Firestore.
// Columns win when they have a value; otherwise the original Firestore data in
// old_data is used. This lets pages move to Azure with very few edits.

const has = (v) =>
    v !== null && v !== undefined && v !== "" && !(Array.isArray(v) && v.length === 0);
const pick = (v, fallback) => (has(v) ? v : fallback);
const num = (v) => (v === null || v === undefined ? undefined : Number(v));

export function shapeJob(j) {
    const old = j.old_data || {};
    return {
        ...old,
        id: j.id,
        slug: pick(j.slug, old.slug),
        title: pick(j.title, old.title),
        description: pick(j.description, old.description),
        companyId: j.company_id,
        companyName: pick(j.company_name, old.companyName),
        companyLogo: pick(j.company_logo, old.companyLogo),
        location: pick(old.location, j.city),
        targetCountry: pick(j.country, old.targetCountry),
        salaryMin: pick(num(j.pay_min), old.salaryMin),
        salaryMax: pick(num(j.pay_max), old.salaryMax),
        currency: pick(j.currency, old.currency),
        skills: pick(j.skills, old.skills || []),
        applicants: j.applicants ?? old.applicants,
        createdAt: j.created_at,
        publishedAt: j.created_at,
    };
}

export function shapeProfile(a, acc, uid) {
    const old = a.old_data || {};
    return {
        ...old,
        uid,
        email: acc.email,
        phone: String(old.phone || "").startsWith("+") ? old.phone : pick(acc.phone, old.phone),
        name: pick(a.full_name, old.name),
        title: pick(a.headline, old.title),
        bio: pick(a.bio, old.bio),
        city: pick(a.city, old.city),
        state: pick(a.state, old.state),
        country: pick(a.country, old.country),
        location: pick(a.location, old.location),
        photoURL: pick(a.photo_url, old.photoURL),
        resumeURL: has(a.resume_url) ? a.resume_url : "",
        resume: has(a.resume_url)
            ? { name: old.resume?.name || "Resume.pdf", size: old.resume?.size, url: a.resume_url }
            : null,
        slug: pick(a.slug, old.slug),
        profileType: pick(a.profile_type, old.profileType),
        linkedin: pick(a.linkedin_url, old.linkedin),
        github: pick(a.github_url, old.github),
        twitter: pick(a.twitter_url, old.twitter),
        portfolio: pick(a.portfolio_url, old.portfolio),
        about: {
            ...(old.about || {}),
            skills: pick(a.skills, old.about?.skills || []),
        },
    };
}