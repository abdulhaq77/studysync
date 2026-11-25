import type { StudyRoomTheme } from "../types/room";

export const roomThemeStyles: Record<
  StudyRoomTheme,
  {
    avatar: string;
    subject: string;
    indicator: string;
  }
> = {
  blue: {
    avatar: "bg-blue-100 text-blue-700",
    subject: "text-blue-600",
    indicator: "bg-blue-500",
  },
  violet: {
    avatar: "bg-violet-100 text-violet-700",
    subject: "text-violet-600",
    indicator: "bg-violet-500",
  },
  emerald: {
    avatar: "bg-emerald-100 text-emerald-700",
    subject: "text-emerald-600",
    indicator: "bg-emerald-500",
  },
};

/**
 * Derive a consistent presentation theme from the subject.
 * Presentation-only logic; not part of the API data model.
 */
export function getRoomTheme(subject: string): StudyRoomTheme {
  const themes: StudyRoomTheme[] = ["blue", "violet", "emerald"];

  const hash = [...subject.toLowerCase()].reduce(
    (total, character) => total + character.charCodeAt(0),
    0,
  );

  return themes[hash % themes.length] ?? "blue";
}

/**
 * Generate initials from the actual room name.
 */
export function getRoomInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);

  if (words.length === 0) return "SR";

  if (words.length === 1) {
    return words[0].slice(0, 2).toUpperCase();
  }

  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}
