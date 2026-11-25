import { useMemo, useState } from "react";
import { Link } from "react-router-dom";

import {
  Search,
  Users,
  BookOpen,
  Loader2,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
} from "lucide-react";

import { useExploreRooms } from "../hooks/useExploreRooms";

export function ExploreRoomsPage() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const query = useMemo(
    () => ({
      page,
      limit: 12,
      ...(search.trim() ? { search: search.trim() } : {}),
    }),
    [page, search],
  );

  const { rooms, pagination, isLoading, isError, isFetching, refetch } =
    useExploreRooms(query);

  function handleSearch(value: string) {
    setSearch(value);
    setPage(1);
  }

  return (
    <div className="mx-auto max-w-362.5 px-5 py-8 md:px-9 md:py-10">
      {/* Page Header */}
      <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Explore Study Rooms
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            Discover public learning spaces and connect with other students.
          </p>
        </div>

        <button
          type="button"
          onClick={() => refetch()}
          disabled={isFetching}
          className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw size={15} className={isFetching ? "animate-spin" : ""} />
          Refresh
        </button>
      </div>

      {/* Search */}
      <div className="mt-8">
        <div className="relative max-w-xl">
          <Search
            size={19}
            className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
          />

          <input
            type="search"
            value={search}
            maxLength={80}
            onChange={(event) => handleSearch(event.target.value)}
            placeholder="Search rooms by name, subject or description..."
            className="w-full rounded-xl border border-slate-200 bg-white py-3.5 pl-12 pr-4 text-sm text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
          />
        </div>
      </div>

      {/* Results Header */}
      <div className="mt-9 flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            Public study rooms
          </h2>

          <p className="mt-1 text-xs text-slate-400">
            {pagination?.total ?? 0} rooms available to explore
          </p>
        </div>
      </div>

      {/* Loading */}
      {isLoading ? (
        <div className="flex min-h-64 items-center justify-center">
          <Loader2 size={32} className="animate-spin text-blue-600" />
        </div>
      ) : isError ? (
        /* Error */
        <div className="mt-6 rounded-2xl border border-red-100 bg-white p-10 text-center">
          <p className="font-semibold text-slate-800">
            Unable to load public rooms
          </p>

          <p className="mt-2 text-sm text-slate-500">
            Please check your connection and try again.
          </p>

          <button
            type="button"
            onClick={() => refetch()}
            className="mt-5 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
          >
            Try again
          </button>
        </div>
      ) : rooms.length === 0 ? (
        /* Empty State */
        <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <BookOpen size={34} className="mx-auto text-slate-300" />

          <h3 className="mt-4 font-semibold text-slate-800">
            {search.trim()
              ? "No matching study rooms"
              : "No public rooms available"}
          </h3>

          <p className="mt-2 text-sm text-slate-500">
            {search.trim()
              ? "Try another search term."
              : "Check back later to discover new study rooms."}
          </p>
        </div>
      ) : (
        <>
          {/* Room Cards */}
          <div className="mt-6 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {rooms.map((room) => (
              <article
                key={room._id}
                className="group rounded-[20px] border border-slate-200/80 bg-white p-5 shadow-sm shadow-slate-200/30 transition hover:-translate-y-1 hover:shadow-lg hover:shadow-slate-200/50"
              >
                <div className="flex items-start justify-between">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-700">
                    <BookOpen size={22} />
                  </div>

                  <span className="rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">
                    Public
                  </span>
                </div>

                <p className="mt-5 text-xs font-medium text-blue-600">
                  {room.subject}
                </p>

                <h3 className="mt-1 text-base font-bold text-slate-900">
                  {room.name}
                </h3>

                <p className="mt-2 min-h-10 line-clamp-2 text-sm leading-5 text-slate-500">
                  {room.description ||
                    "Join this collaborative learning space."}
                </p>

                <div className="mt-5 border-t border-slate-100 pt-4">
                  <p className="text-xs text-slate-400">Created by</p>

                  <p className="mt-1 text-sm font-semibold text-slate-700">
                    {room.ownerId?.name ?? "StudySync student"}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs text-slate-400">
                    <Users size={14} />
                    Public learning space
                  </span>

                  <Link
                    to={`/rooms/${room._id}`}
                    className="flex items-center gap-1.5 text-sm font-semibold text-blue-600 transition hover:text-blue-700"
                  >
                    View room
                    <ArrowUpRight
                      size={16}
                      className="transition group-hover:translate-x-0.5"
                    />
                  </Link>
                </div>
              </article>
            ))}
          </div>

          {/* Pagination */}
          {pagination && pagination.totalPages > 1 && (
            <div className="mt-9 flex items-center justify-between border-t border-slate-200 pt-6">
              <p className="text-xs text-slate-500">
                Page {pagination.page} of {pagination.totalPages}
              </p>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1 || isFetching}
                  onClick={() => setPage((current) => current - 1)}
                  className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronLeft size={16} />
                  Previous
                </button>

                <button
                  type="button"
                  disabled={page >= pagination.totalPages || isFetching}
                  onClick={() => setPage((current) => current + 1)}
                  className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Next
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
