import { api } from "@/lib/api";

export interface RecentOrder {
  id: string;
  plan: "SIMPLE" | "PRO" | "PREMIUM";
  quantity: number;
  totalAmount: number;
  status: "PENDING" | "PAID" | "PROCESSING" | "COMPLETED";
  paymentMethod: "STRIPE" | "COD";
  deliveryAddress: string;
  createdAt: string;
  user: { displayName: string | null; phoneNumber: string | null };
}

export interface DailyActivity {
  date: string;
  orders: number;
  paidOrders: number;
  revenue: number;
  newUsers: number;
  liveEvents: number;
}

export interface PlatformSnapshot {
  totals: { orders: number; paidOrders: number; revenue: number; users: number; events: number };
  drivers: number;
  vehicles: number;
  activeStickers: number;
  organisations: number;
  upcomingEvents: number;
  ordersByStatus: { pending: number; paid: number; processing: number; completed: number };
}

export interface LiveEventCounts {
  today: number;
  yesterday: number;
  last7Days: number;
  previous7Days: number;
  last30Days: number;
  previous30Days: number;
}

export type ActivityKind = "ORDER_PLACED" | "DRIVER_JOINED" | "EVENT_CREATED" | "QUERY_RECEIVED" | "INCIDENT_REPORTED";

export interface ActivityItem {
  id: string;
  kind: ActivityKind;
  title: string;
  detail: string;
  at: string;
}

/** GET /admin/overview: "today" is the Pakistani calendar day. */
export interface AdminOverview {
  today: {
    orders: number;
    ordersYesterday: number;
    paidOrders: number;
    revenue: number;
    newUsers: number;
    newUsersYesterday: number;
    eventsLive: number;
  };
  awaitingReview: {
    cashOrders: number;
    events: number;
    queries: number;
    /** Incidents still open, waiting on a driver, or escalated. */
    incidents: number;
  };
  activity: {
    /** Last 60 Pakistani days, oldest first, today last. */
    days: DailyActivity[];
    liveEvents: LiveEventCounts;
  };
  platform: PlatformSnapshot;
  /** Latest happenings across the platform, newest first. */
  feed: ActivityItem[];
  recentOrders: RecentOrder[];
}

export async function fetchAdminOverview(): Promise<AdminOverview> {
  const response = await api.get("/admin/overview");
  return response.data;
}
