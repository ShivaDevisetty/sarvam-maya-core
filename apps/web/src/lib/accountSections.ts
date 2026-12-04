// A member's Account pages (/account?section=...), shared by the server page and its client menu. No @/ imports.
export const MEMBER_SECTIONS = ["profile", "region", "appearance", "security", "storage", "help", "membership", "planned", "about"] as const;
export type MemberSection = (typeof MEMBER_SECTIONS)[number];
export const memberPage = (section: MemberSection) => `/account?section=${section}`;
