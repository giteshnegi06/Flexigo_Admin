import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate, useOutletContext } from "react-router";
import { CalendarDays, Globe, Home, Inbox, LayoutGrid, LockKeyhole, LogOut, Settings, Star, UserRound } from "lucide-react";
import { api, token, type Me, type Section, type Summary } from "../lib/api";

// The admin shell: brand on the left, one row of tabs in a white pill, sign out on the right. On smaller
// screens the tabs drop to their own row and scroll sideways. Enquiries and Messages show how many are new.
const links = [
  { to: "/", label: "Overview", icon: LayoutGrid, end: true },
  { to: "/calendar", label: "Calendar", icon: CalendarDays, section: "calendar" },
  { to: "/enquiries", label: "Enquiries", icon: Inbox, count: ["newEnquiries", "newMessages"], section: "enquiries" },
  { to: "/reviews", label: "Reviews", icon: Star, count: ["newReviews"], section: "reviews" },
  { to: "/homes", label: "Properties", icon: Home, section: "properties" },
  { to: "/website", label: "Website", icon: Globe, section: "website" },
  { to: "/settings", label: "Settings", icon: Settings, section: "settings" },
] as const;

// What pages read from the shell: the new-item counts and who is signed in (null while loading).
type AdminContext = { summary: Summary | null; me: Me | null };
export const useAdmin = () => useOutletContext<AdminContext>();

/** Shows a page only to people who may use its section; the API refuses the rest anyway. */
export function Need({ section, owner, children }: { section?: Section; owner?: boolean; children: React.ReactNode }) {
  const { me } = useAdmin();
  if (!me) return null;
  const ok = owner ? me.role === "owner" : !section || me.sections.includes(section);
  if (ok) return children;
  return (
    <div className="card mx-auto mt-6 max-w-lg p-6 text-center">
      <span className="mx-auto grid size-12 place-items-center rounded-full bg-canvas text-forest"><LockKeyhole aria-hidden /></span>
      <h1 className="mt-4 text-xl font-semibold text-forest">No access to this part</h1>
      <p className="mt-2 text-sm text-muted">Ask the owner to give your account access{section ? ` to ${section}` : ""}.</p>
    </div>
  );
}

export function Layout() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [summary, setSummary] = useState<Summary | null>(null);
  const [me, setMe] = useState<Me | null>(null);

  useEffect(() => {
    api<Me>("/admin/me").then(setMe).catch(() => {});
  }, []);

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
      {links.filter((l) => !("section" in l) || (me ? me.sections.includes(l.section) : false)).map((l) => {
        const Icon = l.icon;
        const n = "count" in l && summary ? l.count.reduce((sum, k) => sum + summary[k], 0) : 0;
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
        {me?.role === "staff" && (
          <NavLink to="/account" title={`Signed in as ${me.name}`} className={({ isActive }) => `ml-auto flex min-h-11 max-w-48 items-center gap-2 rounded-full px-3.5 text-sm font-medium xl:ml-0 ${isActive ? "bg-forest text-white" : "bg-white text-ink hover:bg-canvas"}`}>
            <UserRound size={17} aria-hidden /> <span className="truncate xl:sr-only 2xl:not-sr-only">{me.name}</span>
          </NavLink>
        )}
        {/* Between laptop and wide screens the tabs need the room, so Sign out shows as its icon only. */}
        <button onClick={signOut} title="Sign out" className={`${me?.role === "staff" ? "" : "ml-auto "}flex min-h-11 items-center gap-2 rounded-full bg-white px-4 text-sm font-medium text-ink shadow-[0_1px_2px_rgb(22_32_27/0.04)] hover:bg-forest hover:text-white xl:ml-0 xl:px-3.5 2xl:px-4`}>
          <LogOut size={17} aria-hidden /> <span className="xl:sr-only 2xl:not-sr-only">Sign out</span>
        </button>
      </header>
      <main className="mx-auto w-full max-w-[90rem] px-4 pb-12 pt-8 sm:px-6 lg:px-8 lg:pt-10">
        <Outlet context={{ summary, me } satisfies AdminContext} />
      </main>
    </div>
  );
}

// Second-level tabs inside a section: Calendar has Bookings and Holidays; Properties has Properties, Locations and Places.
// The main tab stays highlighted on both, because its link also matches the sub-page's address.
// A tab with count shows how many new items wait there (from the same summary as the main tabs).
type SubTab = { to: string; label: string; count?: "newEnquiries" | "newMessages"; ownerOnly?: boolean };
export function SubTabs({ tabs: all }: { tabs: SubTab[] }) {
  const { summary, me } = useAdmin();
  const tabs = all.filter((t) => !t.ownerOnly || me?.role === "owner");
  if (tabs.length < 2) return null;
  return (
    <nav aria-label="Sections" className="mb-5 flex w-fit max-w-full gap-1 overflow-x-auto rounded-full bg-white p-1 ring-1 ring-line no-scrollbar">
      {tabs.map((t) => {
        const n = t.count && summary ? summary[t.count] : 0;
        return (
          <NavLink key={t.to} to={t.to} end className={({ isActive }) => `flex min-h-10 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-medium ${isActive ? "bg-forest text-white" : "text-ink hover:bg-canvas"}`}>
            {({ isActive }) => (
              <>
                {t.label}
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
}

export const settingsTabs: SubTab[] = [
  { to: "/settings", label: "Business details" },
  { to: "/settings/staff", label: "Staff", ownerOnly: true },
  { to: "/settings/password", label: "Password", ownerOnly: true },
];
export const enquiryTabs: SubTab[] = [
  { to: "/enquiries", label: "Booking enquiries", count: "newEnquiries" },
  { to: "/enquiries/messages", label: "Messages", count: "newMessages" },
];

export const calendarTabs = [
  { to: "/calendar", label: "Bookings" },
  { to: "/calendar/holidays", label: "Holidays" },
];
export const propertyTabs = [
  { to: "/homes", label: "Properties" },
  { to: "/homes/locations", label: "Locations" },
  { to: "/homes/places", label: "Places in the guide" },
];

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
