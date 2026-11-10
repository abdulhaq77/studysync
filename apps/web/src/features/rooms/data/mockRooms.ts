import type { StudyRoom } from "../types/room";

export const initialStudyRooms: StudyRoom[] = [
  {
    id: 1,
    name: "Advanced Mathematics",
    subject: "Mathematics",
    members: 6,
    theme: "blue",
    initials: "AM",
    activity: "12 minutes ago",
  },
  {
    id: 2,
    name: "Computer Science Group",
    subject: "Computer Science",
    members: 8,
    theme: "violet",
    initials: "CS",
    activity: "35 minutes ago",
  },
  {
    id: 3,
    name: "Physics Study Circle",
    subject: "Physics",
    members: 4,
    theme: "emerald",
    initials: "PH",
    activity: "Yesterday",
  },
];
