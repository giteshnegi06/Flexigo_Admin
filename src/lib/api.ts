// Admin API client. The session token lives in sessionStorage, so it is cleared when the browser tab closes.
// Trailing slashes are removed: "https://api.example/" would make "//api/..." URLs, which Vercel redirects,
// and browsers refuse redirects on CORS checks, so sign-in would fail with "Cannot reach the API server".
const API = (import.meta.env.VITE_API_URL || "http://localhost:4000").trim().replace(/\/+$/, "");
const KEY = "flexigo-admin-token";

export const token = {
  get: () => sessionStorage.getItem(KEY),
  set: (t: string) => sessionStorage.setItem(KEY, t),
  clear: () => sessionStorage.removeItem(KEY),
};

export class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API}/api${path}`, {
      ...init,
      headers: { "Content-Type": "application/json", ...(token.get() ? { Authorization: `Bearer ${token.get()}` } : {}), ...init.headers },
    });
  } catch {
    // Also what the browser reports when the backend refuses this site's address (CORS), so say how to check both.
    throw new ApiError(
      `Cannot reach the API server at ${API}. Check that the backend is running, and that its ADMIN_URL setting includes ${window.location.origin}.`,
      0,
    );
  }
  const body = await res.json().catch(() => ({}));
  if (res.status === 401 && !path.endsWith("/login")) {
    token.clear();
    window.location.assign("/login");
  }
  if (!res.ok) throw new ApiError(body.error ?? `Request failed (${res.status})`, res.status);
  return body as T;
}

export type Summary = { newEnquiries: number; newMessages: number; newReviews: number; upcomingStays: number; activeHomes: number; blockedNightsThisMonth: number; today: string };
/** Parts of the admin a staff member can be given. Overview is open to everyone; Staff is for the owner only. */
export type Section = "calendar" | "enquiries" | "reviews" | "properties" | "website" | "settings";
export const sectionLabels: Record<Section, { label: string; hint: string }> = {
  calendar: { label: "Calendar", hint: "Bookings, blocking nights and holidays" },
  enquiries: { label: "Enquiries", hint: "Booking enquiries and messages, with guest phone numbers" },
  reviews: { label: "Reviews", hint: "Publishing and hiding guest reviews" },
  properties: { label: "Properties", hint: "Properties, prices, photos, locations and places" },
  website: { label: "Website", hint: "Website text and photos" },
  settings: { label: "Settings", hint: "Contact details, tax and advance" },
};
export type Me = { role: "owner" | "staff"; name: string; email: string | null; sections: Section[] };
export type StaffMember = { id: number; name: string; email: string; sections: Section[]; isActive: boolean; createdAt: string; lastLoginAt: string | null };
export type ReviewStatus = "pending" | "published" | "hidden";
export type GuestReview = { id: number; home: string | null; homeSlug: string | null; guestName: string; guestType: string; rating: number; body: string; stayMonth: string; phone: string | null; status: ReviewStatus; createdAt: string };
export type EnquiryStatus = "new" | "contacted" | "booked" | "closed";
export type Enquiry = {
  id: number;
  home: string;
  checkIn: string;
  checkOut: string;
  adults: number;
  children: number;
  name: string;
  email: string;
  phone: string;
  message: string | null;
  quotedTotal: number;
  status: EnquiryStatus;
  sourcePage: string | null;
  createdAt: string;
};
export type Home = {
  id: number;
  slug: string;
  name: string;
  tagline: string;
  summary: string;
  maxGuests: number;
  bedrooms: number;
  nightlyPrice: number;
  weekendPrice: number;
  compareAtPrice: number | null;
  minNights: number;
  wifiMbps: number | null;
  icalUrl: string | null;
  isActive: boolean;
  coverPhoto: string;
  mapLat: number | null;
  mapLng: number | null;
  mapExact: boolean;
  locationId: number | null;
  propertyType: PropertyType;
  area: string | null;
  bathrooms: number;
  photos: { url: string; alt: string }[];
  highlights: string[];
  story: string;
  checkInTime: string;
  checkOutTime: string;
  houseRules: string[];
  goodFor: StayType[];
  airbnbUrl: string | null;
  rooms: HomeRoom[];
  amenities: HomeAmenity[];
  reviews: HomeReview[];
  /** Reviews about the host, shown on every property's page. */
  sharedReviews: number;
};
export type PropertyType = "apartment" | "villa";
export type StayType = "family" | "couple" | "workation" | "friends";
export type AmenityGroup = "comfort" | "kitchen" | "work" | "safety" | "outside";
export type HomeRoom = { name: string; description: string };
export type HomeAmenity = { group: AmenityGroup; label: string };
export type HomeReview = { guestName: string; guestType: StayType | "general"; rating: number; body: string; source: string; stayMonth: string };
export type BlockedNight = { night: string; source: "airbnb" | "booking" | "manual"; note: string | null };

export const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;
export function prettyDate(iso: string) {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}
export type Holiday = { id: number; day: string; name: string };
export type SiteImage = { key: string; section: string; label: string; url: string; alt: string; sortOrder: number; updatedAt: string };
export type ContactRequest = { id: number; name: string; phone: string; message: string | null; status: EnquiryStatus; sourcePage: string | null; createdAt: string };
export type Location = { id: number; slug: string; name: string; description: string; image: string; imageAlt: string; sortOrder: number; isActive: boolean; homes: number };

/** Where to load a photo from. Uploaded photos are saved as "/api/media/<id>", which lives on the API server. */
export const imgSrc = (url: string) => (url.startsWith("/api/media/") ? API + url : url);
/** A smaller copy for cards: Unsplash photos are asked for at card size instead of full width. */
export const thumbSrc = (url: string, width = 720) => (url.startsWith("https://images.unsplash.com/") ? url.replace(/([?&])w=\d+/, `$1w=${width}`) : imgSrc(url));

const MAX_SIDE = 2000; // longest side after shrinking; plenty for full-screen photos
const QUALITY = 0.82;

/** Shrinks a photo to WebP in the browser (at most 2000 px on its longest side), then uploads it. Returns its path. */
export async function uploadImage(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new ApiError(`${file.name} is not a photo.`, 400);
  let blob: Blob = file;
  let width: number | undefined;
  let height: number | undefined;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    width = Math.round(bitmap.width * scale);
    height = Math.round(bitmap.height * scale);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();
    const webp = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", QUALITY));
    if (webp && webp.type === "image/webp") blob = webp; // older browsers without WebP keep the original file
  } catch {
    // The browser could not read it (for example HEIC on Windows); send it as it is and let the server decide.
  }
  const query = width && height ? `?w=${width}&h=${height}` : "";
  let res: Response;
  try {
    res = await fetch(`${API}/api/admin/media${query}`, { method: "POST", headers: { "Content-Type": blob.type || "application/octet-stream", Authorization: `Bearer ${token.get()}` }, body: blob });
  } catch {
    throw new ApiError(`Could not upload ${file.name}. Check your connection and try again.`, 0);
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(body.error ?? `Upload failed (${res.status})`, res.status);
  return body.url as string;
}

/** One guest's stay (or a pending enquiry) on the timeline. Check-out is the morning they leave. */
export type Stay = { id: number; homeId: number; name: string; phone: string; checkIn: string; checkOut: string; adults: number; children: number; quotedTotal: number; status: EnquiryStatus };
/** Back-to-back blocked nights: `to` is the morning after the last night. */
export type Block = { homeId: number; source: BlockedNight["source"]; note: string | null; from: string; to: string };
export type StaysData = { today: string; homes: { id: number; name: string; coverPhoto: string }[]; stays: Stay[]; blocks: Block[] };
export type Settings = { hostName: string; phone: string; email: string; whatsappNumber: string; taxPercent: number; advancePercent: number };
export type PlaceCategory = "sight" | "walk" | "day-trip" | "cafe" | "essentials";
export type Place = { id: number; name: string; category: PlaceCategory; description: string; minutesByCar: number | null; sortOrder: number; locationId: number | null };
/** Website text: each part is free-form JSON whose shape the "Website text" page describes. */
export type ContentKey = "home" | "dayStory" | "seasons" | "stayTypes" | "faqs" | "about" | "guide" | "policies";
export type ContentResponse = { content: Record<ContentKey, unknown>; defaults: Record<ContentKey, unknown>; saved: Partial<Record<ContentKey, string>> };
