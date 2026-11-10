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
