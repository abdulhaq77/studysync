export type StudyRoomTheme = "blue" | "violet" | "emerald";

export interface StudyRoom {
  id: number;
  name: string;
  subject: string;
  members: number;
  theme: StudyRoomTheme;
  initials: string;
  activity: string;
}

export interface CreateStudyRoomInput {
  name: string;
  subject: string;
}
