export const teamMembers = Array.from({ length: 6 }, (_, index) => ({
  id: "team-" + String(index + 1).padStart(2, "0"),
  name: null as string | null,
  role: null as string | null,
  bio: null as string | null,
  image: null as string | null,
}));

// Profiles stay private until a separate instruction approves their public release.
export const teamReleaseEnabled = false;

export const teamIsPublished = teamReleaseEnabled && teamMembers.length > 0
  && teamMembers.every(member => Boolean(member.name && member.role && member.bio && member.image));
