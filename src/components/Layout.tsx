import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router";
import { CalendarDays, Home, Images, Inbox, LayoutGrid, LogOut, MapPinned, MessageSquareText, PartyPopper, Star } from "lucide-react";
import { api, token, type Summary } from "../lib/api";

// The admin shell: brand on the left, one row of tabs in a white pill, sign out on the right. On smaller
// screens the tabs drop to their own row and scroll sideways. Enquiries and Messages show how many are new.
const links = [
  { to: "/", label: "Overview", icon: LayoutGrid, end: true },
  { to: "/calendar", label: "Calendar", icon: CalendarDays },
  { to: "/enquiries", label: "Enquiries", icon: Inbox, count: "newEnquiries" },
  { to: "/messages", label: "Messages", icon: MessageSquareText, count: "newMessages" },
  { to: "/reviews", label: "Reviews", icon: Star, count: "newReviews" },
  { to: "/homes", label: "Properties", icon: Home },
  { to: "/locations", label: "Locations", icon: MapPinned },
  { to: "/holidays", label: "Holidays", icon: PartyPopper },
  { to: "/images", label: "Photos", icon: Images },
] as const;

export function Layout() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [summary, setSummary] = useState<Summary | null>(null);

  // Refresh the counts on every page change, so a handled enquiry stops showing as new.
  // Pages that change a count (publishing a review) send "admin:counts" so the badge updates straight away.
  useEffect(() => {
    const load = () => api<Summary>("/admin/summary").then(setSummary).catch(() => {});
    load();
    window.addEventListener("admin:counts", load);
    return () => window.removeEventListener("admin:counts", load);
  }, [pathname]);

  const signOut = () => {
    token.clear();
    navigate("/login");
  };

  const tabs = (
    <nav aria-label="Admin" className="no-scrollbar flex gap-1 overflow-x-auto rounded-full bg-white p-1.5 shadow-[0_1px_2px_rgb(22_32_27/0.04),0_10px_30px_-18px_rgb(22_32_27/0.18)]">
      {links.map((l) => {
        const Icon = l.icon;
        const n = "count" in l && summary ? summary[l.count] : 0;
        return (
          <NavLink
            key={l.to}
            to={l.to}
            end={"end" in l}
            className={({ isActive }) =>
              `flex min-h-10 shrink-0 items-center gap-1.5 rounded-full px-3 text-sm font-medium transition-colors 2xl:gap-2 2xl:px-4 ${isActive ? "bg-forest text-white" : "text-ink hover:bg-canvas"}`
            }
          >
            {({ isActive }) => (
              <>
                <Icon size={17} aria-hidden />
                {l.label}
                {n > 0 && (
                  <span className={`grid min-w-5 place-items-center rounded-full px-1.5 text-xs font-semibold leading-5 ${isActive ? "bg-white/20 text-white" : "bg-canvas text-ink"}`}>
                    {n}
                    <span className="sr-only"> new</span>
                  </span>
                )}
              </>
            )}
          </NavLink>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex max-w-[90rem] flex-wrap items-center gap-x-4 gap-y-3 2xl:gap-x-6 px-4 pt-4 sm:px-6 lg:px-8 lg:pt-6">
        <NavLink to="/" className="flex items-center gap-3 rounded-full">
          <span className="grid size-11 place-items-center rounded-full bg-forest font-semibold text-white">F</span>
          <span className="leading-tight">
            <span className="block text-lg font-semibold text-forest">FlexiGo</span>
            <span className="block text-xs text-muted">Stays admin</span>
          </span>
        </NavLink>
        <div className="order-last w-full min-w-0 xl:order-none xl:mx-auto xl:w-auto">{tabs}</div>
        {/* Between laptop and wide screens the tabs need the room, so Sign out shows as its icon only. */}
        <button onClick={signOut} title="Sign out" className="ml-auto flex min-h-11 items-center gap-2 rounded-full bg-white px-4 text-sm font-medium text-ink shadow-[0_1px_2px_rgb(22_32_27/0.04)] hover:bg-forest hover:text-white xl:ml-0 xl:px-3.5 2xl:px-4">
          <LogOut size={17} aria-hidden /> <span className="xl:sr-only 2xl:not-sr-only">Sign out</span>
        </button>
      </header>
      <main className="mx-auto w-full max-w-[90rem] px-4 pb-12 pt-8 sm:px-6 lg:px-8 lg:pt-10">
        <Outlet />
      </main>
    </div>
  );
}

export function PageTitle({ title, subtitle, children }: { title: string; subtitle?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4 lg:mb-8">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight text-forest sm:text-4xl">{title}</h1>
        {subtitle && <p className="mt-2 text-sm text-muted">{subtitle}</p>}
      </div>
      {children}
    </div>
  );
}

export function ErrorNote({ message }: { message: string | null }) {
  if (!message) return null;
  return <p role="alert" className="mb-4 rounded-2xl bg-red-50 p-3 text-sm text-red-800">{message}</p>;
}
