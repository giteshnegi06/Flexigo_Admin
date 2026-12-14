import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, Navigate, RouterProvider } from "react-router";
import "./index.css";
import { token } from "./lib/api";
import { Layout } from "./components/Layout";
import { LoginPage } from "./pages/Login";
import { DashboardPage } from "./pages/Dashboard";
import { EnquiriesPage } from "./pages/Enquiries";
import { HomesPage } from "./pages/Homes";
import { CalendarPage } from "./pages/Calendar";
import { HolidaysPage } from "./pages/Holidays";
import { MessagesPage } from "./pages/Messages";
import { ReviewsPage } from "./pages/Reviews";
import { LocationsPage } from "./pages/Locations";
import { ContentPage } from "./pages/Content";
import { PlacesPage } from "./pages/Places";
import { SettingsPage } from "./pages/Settings";
import { StaffPage } from "./pages/Staff";
import { AccountPage, OwnerPasswordPage } from "./pages/Account";
import { Need } from "./components/Layout";

function RequireAuth({ children }: { children: React.ReactNode }) {
  return token.get() ? children : <Navigate to="/login" replace />;
}

const router = createBrowserRouter([
  { path: "/login", element: <LoginPage /> },
  {
    path: "/",
    element: (
      <RequireAuth>
        <Layout />
      </RequireAuth>
    ),
    children: [
      { index: true, element: <DashboardPage /> },
      { path: "enquiries", element: <Need section="enquiries"><EnquiriesPage /></Need> },
      { path: "homes", element: <Need section="properties"><HomesPage /></Need> },
      { path: "homes/locations", element: <Need section="properties"><LocationsPage /></Need> },
      { path: "locations", element: <Navigate to="/homes/locations" replace /> },
      { path: "calendar", element: <Need section="calendar"><CalendarPage /></Need> },
      { path: "calendar/holidays", element: <Need section="calendar"><HolidaysPage /></Need> },
      { path: "holidays", element: <Navigate to="/calendar/holidays" replace /> },
      { path: "enquiries/messages", element: <Need section="enquiries"><MessagesPage /></Need> },
      { path: "messages", element: <Navigate to="/enquiries/messages" replace /> },
      { path: "reviews", element: <Need section="reviews"><ReviewsPage /></Need> },
      { path: "website", element: <Need section="website"><ContentPage /></Need> },
      { path: "images", element: <Navigate to="/website" replace /> },
      { path: "text", element: <Navigate to="/website" replace /> },
      { path: "homes/places", element: <Need section="properties"><PlacesPage /></Need> },
      { path: "places", element: <Navigate to="/homes/places" replace /> },
      { path: "settings", element: <Need section="settings"><SettingsPage /></Need> },
      { path: "settings/staff", element: <Need owner><StaffPage /></Need> },
      { path: "settings/password", element: <Need owner><OwnerPasswordPage /></Need> },
      { path: "account", element: <Need><AccountPage /></Need> },
      { path: "*", element: <Navigate to="/" replace /> },
    ],
  },
]);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
