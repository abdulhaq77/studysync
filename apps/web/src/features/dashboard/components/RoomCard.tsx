import { Link } from "react-router-dom";
import { ArrowUpRight, Clock3, Globe, LockKeyhole } from "lucide-react";

import { RoomAvatar } from "../../rooms/components/RoomAvatar";
import { getRoomTheme, roomThemeStyles } from "../../rooms/utils/roomStyles";
import { formatRoomActivity } from "../../rooms/utils/roomFormatters";

import type { StudyRoom } from "../../rooms/types/room";

interface RoomCardProps {
  room: StudyRoom;
}

export function RoomCard({ room }: RoomCardProps) {
  const theme = roomThemeStyles[getRoomTheme(room.subject)];

  const VisibilityIcon = room.visibility === "public" ? Globe : LockKeyhole;

  const visibilityLabel =
    room.visibility === "public" ? "Public room" : "Private room";

  const role = room.role ?? "member";
  const roleLabel = role.charAt(0).toUpperCase() + role.slice(1);

  return (
    <Link
      to={`/rooms/${room._id}`}
      aria-label={`Open ${room.name} study room`}
      className="group block rounded-[20px] focus:outline-none focus-visible:ring-4 focus-visible:ring-blue-500/20"
    >
      <article className="h-full rounded-[20px] border border-slate-200/80 bg-white p-5 shadow-sm shadow-slate-200/30 transition hover:-translate-y-1 hover:shadow-lg hover:shadow-slate-200/50">
        <div className="flex items-start justify-between">
          <RoomAvatar room={room} size="lg" />

          <span className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600">
            {roleLabel}
          </span>
        </div>

        <p className={`mt-5 text-xs font-medium ${theme.subject}`}>
          {room.subject}
        </p>

        <h3 className="mt-1 text-base font-bold text-slate-900">{room.name}</h3>

        {room.description && (
          <p className="mt-2 line-clamp-2 text-sm leading-5 text-slate-500">
            {room.description}
          </p>
        )}

        <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <VisibilityIcon size={15} />
            {visibilityLabel}
          </div>

          <div className="flex items-center gap-1.5 text-xs text-slate-400">
            <Clock3 size={14} />
            {formatRoomActivity(room.updatedAt)}
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between">
          <span className="text-xs text-slate-400">Shared workspace</span>

          <ArrowUpRight
            size={17}
            aria-hidden="true"
            className="text-slate-400 transition group-hover:text-blue-600"
          />
        </div>
      </article>
    </Link>
  );
}
