import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  BookOpen,
  Globe,
  Lock,
  Loader2,
  Plus,
  RefreshCw,
  Users,
} from "lucide-react";

import { useStudyRooms } from "../hooks/useStudyRooms";

interface MyStudyRoomsPageProps {
  searchQuery?: string;
}

export function MyStudyRoomsPage({ searchQuery = "" }: MyStudyRoomsPageProps) {
  const [page, setPage] = useState(1);
  const limit = 12;

  const normalizedSearch = searchQuery.trim();

  useEffect(() => {
    setPage(1);
  }, [normalizedSearch]);

  const { rooms, pagination, isLoading, isFetching, isError, error, refetch } =
    useStudyRooms({
      page,
      limit,
      search: normalizedSearch || undefined,
    });

  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 size={32} className="animate-spin text-blue-600" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="mx-auto max-w-3xl p-8 text-center">
        <h2 className="text-lg font-bold text-slate-900">
          Unable to load your study rooms
        </h2>

        <p className="mt-2 text-sm text-red-500">
          {error?.message || "Something went wrong. Please try again."}
        </p>

        <button
          type="button"
          onClick={() => refetch()}
          className="mt-5 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700"
        >
          Try again
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-362.5 px-5 py-8 md:px-9 md:py-10">
      <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
        <div>
          <p className="text-sm font-medium text-blue-600">
            Your collaborative workspace
          </p>

          <h1 className="mt-2 text-2xl font-bold text-slate-900">
            My Study Rooms
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            Manage and access all the study rooms you've joined or created.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => refetch()}
            disabled={isFetching}
            aria-label="Refresh study rooms"
            className="rounded-xl border border-slate-200 bg-white p-3 text-slate-600 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw size={18} className={isFetching ? "animate-spin" : ""} />
          </button>

          <Link
            to="/dashboard"
            className="flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700"
          >
            <Plus size={17} />
            Create room
          </Link>
        </div>
      </div>

      <div className="mt-8 flex flex-wrap items-center gap-3">
        <div className="rounded-xl border border-slate-200 bg-white px-5 py-3">
          <p className="text-xs text-slate-400">Total rooms</p>
          <p className="mt-1 text-xl font-bold text-slate-900">
            {pagination?.total ?? rooms.length}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white px-5 py-3">
          <p className="text-xs text-slate-400">Current page</p>
          <p className="mt-1 text-xl font-bold text-slate-900">
            {pagination?.page ?? page}
          </p>
        </div>
      </div>

      {rooms.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
            <BookOpen size={26} />
          </div>

          <h2 className="mt-5 text-lg font-bold text-slate-900">
            {normalizedSearch
              ? "No matching study rooms"
              : "No study rooms yet"}
          </h2>

          <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">
            {normalizedSearch
              ? "Try searching with another room name or subject."
              : "Create your first study room or join an existing room using an invitation code."}
          </p>

          {!normalizedSearch && (
            <Link
              to="/rooms/join"
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700"
            >
              Join a study room
            </Link>
          )}
        </div>
      ) : (
        <>
          <div className="mt-8 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {rooms.map((room) => (
              <Link
                key={room._id}
                to={`/rooms/${room._id}`}
                className="group rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:border-blue-200 hover:shadow-lg"
              >
                <div className="flex items-start justify-between">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                    <BookOpen size={23} />
                  </div>

                  <span
                    className={`flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${
                      room.visibility === "private"
                        ? "bg-amber-50 text-amber-700"
                        : "bg-emerald-50 text-emerald-700"
                    }`}
                  >
                    {room.visibility === "private" ? (
                      <Lock size={12} />
                    ) : (
                      <Globe size={12} />
                    )}
                    {room.visibility}
                  </span>
                </div>

                <p className="mt-5 text-xs font-semibold uppercase tracking-wide text-blue-600">
                  {room.subject}
                </p>

                <h2 className="mt-2 text-lg font-bold text-slate-900 group-hover:text-blue-600">
                  {room.name}
                </h2>

                <p className="mt-2 line-clamp-2 min-h-10 text-sm text-slate-500">
                  {room.description || "Collaborative study workspace."}
                </p>

                <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <Users size={15} />
                    <span className="capitalize">{room.role}</span>
                  </div>

                  <span className="flex items-center gap-1 text-xs font-semibold text-blue-600">
                    Open room
                    <ArrowUpRight
                      size={15}
                      className="transition group-hover:translate-x-0.5"
                    />
                  </span>
                </div>

                <p className="mt-3 text-xs text-slate-400">
                  Updated {new Date(room.updatedAt).toLocaleDateString()}
                </p>
              </Link>
            ))}
          </div>

          {pagination && pagination.totalPages > 1 && (
            <div className="mt-8 flex items-center justify-center gap-4">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((current) => current - 1)}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-600 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Previous
              </button>

              <span className="text-sm text-slate-500">
                Page {pagination.page} of {pagination.totalPages}
              </span>

              <button
                type="button"
                disabled={page >= pagination.totalPages}
                onClick={() => setPage((current) => current + 1)}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-600 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
