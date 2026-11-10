import { ArrowUpRight, Clock3, MoreHorizontal, Users } from "lucide-react";

import { RoomAvatar } from "../../rooms/components/RoomAvatar";
import { roomThemeStyles } from "../../rooms/utils/roomStyles";

import type { StudyRoom } from "../../rooms/types/room";

interface RoomCardProps {
  room: StudyRoom;
}

export function RoomCard({ room }: RoomCardProps) {
  const theme = roomThemeStyles[room.theme];

  return (
    <article className="group rounded-[20px] border border-slate-200/80 bg-white p-5 shadow-sm shadow-slate-200/30 transition hover:-translate-y-1 hover:shadow-lg hover:shadow-slate-200/50">
      <div className="flex items-start justify-between">
        <RoomAvatar room={room} size="lg" />

        <button
          type="button"
          aria-label={`More options for ${room.name}`}
          className="rounded-lg p-2 text-slate-400 hover:bg-slate-50"
        >
          <MoreHorizontal size={19} />
        </button>
      </div>

      <p className={`mt-5 text-xs font-medium ${theme.subject}`}>
        {room.subject}
      </p>

      <h3 className="mt-1 text-base font-bold text-slate-900">{room.name}</h3>

      <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <Users size={15} />
          {room.members} members
        </div>

        <div className="flex items-center gap-1.5 text-xs text-slate-400">
          <Clock3 size={14} />
          {room.activity}
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between">
        <span className="text-xs text-slate-400">Shared workspace</span>

        <ArrowUpRight
          size={17}
          className="text-slate-400 transition group-hover:text-blue-600"
        />
      </div>
    </article>
  );
}
