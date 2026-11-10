import { lazy, Suspense, useState } from "react";

import {
  createBrowserRouter,
  Navigate,
  RouterProvider,
} from "react-router-dom";

import { useAuth } from "../features/auth/hooks/useAuth";

import { AppLayout } from "../components/layout/AppLayout";

import {
  GuestRoute,
  ProtectedRoute,
} from "../features/auth/components/ProtectedRoute";

// Lazy-loaded feature pages.
const DashboardPage = lazy(() =>
  import("../features/dashboard/pages/DashboardPage").then((module) => ({
    default: module.DashboardPage,
  })),
);

const LoginPage = lazy(() =>
  import("../features/auth/pages/LoginPage").then((module) => ({
    default: module.LoginPage,
  })),
);

const RegisterPage = lazy(() =>
  import("../features/auth/pages/RegisterPage").then((module) => ({
    default: module.RegisterPage,
  })),
);

// Reusable loading fallback.
function RouteLoader() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f7f8fc]">
      <div
        className="h-9 w-9 animate-spin rounded-full border-4 border-blue-100 border-t-blue-600"
        role="status"
        aria-label="Loading page"
      />
    </div>
  );
}

function DashboardRoute() {
  const { user, logout } = useAuth();

  const [searchQuery, setSearchQuery] = useState("");

  return (
    <AppLayout
      activeItem="Dashboard"
      onNavigate={() => {}}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      onLogout={logout}
    >
      <DashboardPage
        userName={user?.name ?? "Student"}
        searchQuery={searchQuery}
      />
    </AppLayout>
  );
}

const router = createBrowserRouter([
  {
    element: <GuestRoute />,
    children: [
      {
        path: "/login",
        element: <LoginPage />,
      },
      {
        path: "/register",
        element: <RegisterPage />,
      },
    ],
  },
  {
    element: <ProtectedRoute />,
    children: [
      {
        path: "/dashboard",
        element: <DashboardRoute />,
      },
    ],
  },
  {
    path: "/",
    element: <Navigate to="/dashboard" replace />,
  },
  {
    path: "*",
    element: <Navigate to="/dashboard" replace />,
  },
]);

export default function App() {
  return (
    <Suspense fallback={<RouteLoader />}>
      <RouterProvider router={router} />
    </Suspense>
  );
}
