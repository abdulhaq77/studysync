import { useState } from "react";
import { AlertCircle, RefreshCw } from "lucide-react";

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

  const normalizedSearch = searchQuery.trim();

  const {
    rooms,
    pagination,
    isLoading,
    isError,
    error,
    isCreating,
    createRoomAsync,
    createRoomError,
    refetch,
  } = useStudyRooms({
    page: 1,
    limit: 12,
    ...(normalizedSearch ? { search: normalizedSearch } : {}),
  });

  async function handleCreateRoom(input: CreateStudyRoomInput) {
    await createRoomAsync(input);
  }

  return (
    <>
      <div className="mx-auto max-w-[1450px] px-5 py-8 md:px-9 md:py-10">
        <WelcomeSection
          userName={userName}
          onCreateRoom={() => setIsCreateModalOpen(true)}
        />

        <DashboardStats
          totalRooms={isLoading || isError ? "—" : (pagination?.total ?? 0)}
        />

        {isLoading ? (
          <section
            className="mt-11 rounded-[20px] border border-slate-200 bg-white p-10 text-center"
            aria-live="polite"
          >
            <RefreshCw
              className="mx-auto animate-spin text-blue-600"
              size={25}
            />

            <p className="mt-3 text-sm font-medium text-slate-600">
              Loading your study rooms...
            </p>
          </section>
        ) : isError ? (
          <section
            className="mt-11 rounded-[20px] border border-red-100 bg-white p-10 text-center"
            role="alert"
          >
            <AlertCircle className="mx-auto text-red-500" size={28} />

            <p className="mt-3 text-sm font-semibold text-slate-800">
              Unable to load study rooms
            </p>

            <p className="mt-1 text-xs text-slate-500">
              {error?.message || "Something went wrong. Please try again."}
            </p>

            <button
              type="button"
              onClick={() => void refetch()}
              className="mt-5 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"
            >
              Try again
            </button>
          </section>
        ) : (
          <RoomsSection
            rooms={rooms}
            totalRooms={pagination?.total ?? rooms.length}
          />
        )}

        <LearningJourneyCard />
      </div>

      <CreateRoomModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onSubmit={handleCreateRoom}
        isSubmitting={isCreating}
        submitError={createRoomError?.message ?? null}
      />
    </>
  );
}
