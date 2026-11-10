import { useCallback, useMemo, useState } from "react";

import { initialStudyRooms } from "../data/mockRooms";

import type { CreateStudyRoomInput, StudyRoom } from "../types/room";

export function useStudyRooms() {
  const [rooms, setRooms] = useState<StudyRoom[]>(initialStudyRooms);

  const createRoom = useCallback(
    ({ name, subject }: CreateStudyRoomInput): StudyRoom | null => {
      const normalizedName = name.trim();
      const normalizedSubject = subject.trim();

      if (!normalizedName || !normalizedSubject) {
        return null;
      }

      const newRoom: StudyRoom = {
        id: Date.now(),
        name: normalizedName,
        subject: normalizedSubject,
        members: 1,
        theme: "blue",
        initials: normalizedName.slice(0, 2).toUpperCase(),
        activity: "Just created",
      };

      setRooms((currentRooms) => [newRoom, ...currentRooms]);

      return newRoom;
    },
    [],
  );

  const totalMembers = useMemo(
    () => rooms.reduce((total, room) => total + room.members, 0),
    [rooms],
  );

  return {
    rooms,
    totalMembers,
    createRoom,
  };
}
