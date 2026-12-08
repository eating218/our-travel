export type TransportMode =
  | "train" | "subway" | "shinkansen" | "bus"
  | "taxi" | "walking" | "other";

export type RouteSource = "manual" | "online";

export interface TransportStop {
  name: string;
  arrivalTime?: string;
  departureTime?: string;
  platform?: string;
}

export interface SavedTransportRoute {
  id: string;
  source: RouteSource;
  origin: string;
  destination: string;
  mode: TransportMode;
  durationMinutes?: number;
  fareJPY?: number;
  transfers?: TransportStop[];
  departureTime?: string;
  arrivalTime?: string;
  notes?: string;
  isFavorite: boolean;
  createdAt: string;
  updatedAt: string;
  lastCheckedAt?: string;
}

export type RouteInput = Pick<SavedTransportRoute, "origin" | "destination" | "mode"> &
  Partial<Pick<SavedTransportRoute, "durationMinutes" | "fareJPY" | "notes" | "transfers" | "departureTime" | "arrivalTime">>;
