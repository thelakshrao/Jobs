const filled = (v) => typeof v === "string" && v.trim().length > 0;
const has = (arr, ...keys) =>
  Array.isArray(arr) && arr.some((x) => keys.every((k) => filled(x?.[k])));

// Old profiles stored the summary in two places (about.description + profile.bio).
// The longer one wins, so a short old "About" can't hide a better bio.
export const getSummary = (about = {}, profile = {}) =>
  [about.description, profile.bio]
    .map((s) => (typeof s === "string" ? s.trim() : ""))
    .sort((a, b) => b.length - a.length)[0];

export function computeCompletedItems({
  profile = {},
  about = {},
  experiences = [],
  educations = [],
  projects = [],
  resumeURL = "",
}) {
  const fresher = about.isFresher === true;

  const experience = fresher
    ? about.hasFreelanceExp
      ? filled(about.freelanceExperience) && filled(about.freelanceRole)
      : true
    : has(experiences, "title", "company");

  return {
    basicInfo:
      filled(profile.name) &&
      filled(profile.title || about.targetRole || about.currentRole) &&
      [profile.location, profile.city, profile.country].some(filled) &&
      (filled(profile.phone) || filled(profile.email)),
    photo: filled(profile.photoURL),
    about:
      getSummary(about, profile).length >= 200 &&
      filled(about.experience) &&
      filled(about.expectedSalary) &&
      filled(about.availability),
    skills: (about.skills || []).length >= 3,
    // Freshers must show projects; experienced people are covered by work experience.
    projects: has(projects, "name") || (!fresher && experience),
    experience,
    desiredRoles: (about.lookingForRoles || []).length >= 3,
    education: has(educations, "type", "institution"),
    links: ["linkedin", "github", "portfolio", "twitter"].some((k) =>
      filled(profile[k])
    ),
    resume: filled(resumeURL),
    fresher,
  };
}