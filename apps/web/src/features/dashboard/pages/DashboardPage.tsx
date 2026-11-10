import { useMemo, useState } from "react";

import { useStudyRooms } from "../../rooms/hooks/useStudyRooms";
import { CreateRoomModal } from "../../rooms/components/CreateRoomModal";

import type { CreateStudyRoomInput } from "../../rooms/types/room";

import { WelcomeSection } from "../components/WelcomeSection";
import { DashboardStats } from "../components/DashboardStats";
import { RoomsSection } from "../components/RoomsSection";
import { LearningJourneyCard } from "../components/LearningJourneyCard";

interface DashboardPageProps {
  userName?: string;
  searchQuery?: string;
}

export function DashboardPage({
  userName = "Student",
  searchQuery = "",
}: DashboardPageProps) {
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

  const { rooms, totalMembers, createRoom } = useStudyRooms();

  const filteredRooms = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    if (!query) return rooms;

    return rooms.filter((room) =>
      `${room.name} ${room.subject}`.toLowerCase().includes(query),
    );
  }, [rooms, searchQuery]);

  function handleCreateRoom(input: CreateStudyRoomInput) {
    const createdRoom = createRoom(input);

    if (createdRoom) {
      setIsCreateModalOpen(false);
    }
  }

  return (
    <>
      <div className="mx-auto max-w-[1450px] px-5 py-8 md:px-9 md:py-10">
        <WelcomeSection
          userName={userName}
          onCreateRoom={() => setIsCreateModalOpen(true)}
        />

        <DashboardStats
          totalRooms={rooms.length}
          totalMembers={totalMembers}
          completedTasks="—"
        />

        <RoomsSection rooms={filteredRooms} />

        <LearningJourneyCard />
      </div>

      <CreateRoomModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onSubmit={handleCreateRoom}
      />
    </>
  );
}
