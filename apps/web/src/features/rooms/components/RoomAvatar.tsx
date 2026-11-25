import type { StudyRoom } from "../types/room";

import {
  getRoomInitials,
  getRoomTheme,
  roomThemeStyles,
} from "../utils/roomStyles";

interface RoomAvatarProps {
  room: StudyRoom;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const sizeStyles = {
  sm: "h-8 w-8 rounded-lg text-xs",
  md: "h-10 w-10 rounded-xl text-sm",
  lg: "h-12 w-12 rounded-2xl text-sm",
};

export function RoomAvatar({
  room,
  size = "md",
  className = "",
}: RoomAvatarProps) {
  const theme = roomThemeStyles[getRoomTheme(room.subject)];

  return (
    <div
      role="img"
      aria-label={`${room.subject} room`}
      className={`flex shrink-0 items-center justify-center font-bold ${sizeStyles[size]} ${theme.avatar} ${className}`}
    >
      {getRoomInitials(room.name)}
    </div>
  );
}
