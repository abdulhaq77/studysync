import { Search } from "lucide-react";

import { RoomCard } from "./RoomCard";

import type { StudyRoom } from "../../rooms/types/room";

interface RoomsSectionProps {
  rooms: StudyRoom[];
  totalRooms?: number;
}

export function RoomsSection({
  rooms,
  totalRooms = rooms.length,
}: RoomsSectionProps) {
  return (
    <section className="mt-11">
      <div className="mb-5 flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Your study rooms</h2>

          <p className="mt-1 text-xs text-slate-400">
            Your collaborative learning spaces
          </p>
        </div>

        <span className="text-xs font-medium text-slate-500">
          {totalRooms} rooms
        </span>
      </div>

      {rooms.length === 0 ? (
        <div className="rounded-[20px] border border-dashed border-slate-300 bg-white p-10 text-center">
          <Search className="mx-auto text-slate-300" size={28} />

          <p className="mt-3 text-sm font-semibold text-slate-700">
            No study rooms found
          </p>

          <p className="mt-1 text-xs text-slate-400">
            Create a new room to start learning together.
          </p>
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {rooms.map((room) => (
            <RoomCard key={room._id} room={room} />
          ))}
        </div>
      )}
    </section>
  );
}
