export const teamMembers = Array.from({ length: 6 }, (_, index) => ({
  id: "team-" + String(index + 1).padStart(2, "0"),
  name: null as string | null,
  role: null as string | null,
  bio: null as string | null,
  image: null as string | null,
}));

export const teamIsPublished = teamMembers.length > 0
  && teamMembers.every(member => Boolean(member.name && member.role && member.bio && member.image));
