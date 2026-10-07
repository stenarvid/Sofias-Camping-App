import { localDate } from "@/src/db/planning";

type TripTiming = {
  status?: string;
  scheduled_at?: string | null;
  start_date?: string;
  ready_at?: string | null;
};

export type TripSection = "plan" | "pack" | "memories" | "kit";

/** Scheduled departures use an exact instant; older date-only trips use the local calendar. */
export function isUpcomingTrip(trip: TripTiming, now = new Date()): boolean {
  if (trip.status === "completed") return false;
  return trip.scheduled_at
    ? new Date(trip.scheduled_at).getTime() > now.getTime()
    : (trip.start_date ?? "") > localDate(now);
}

export function isPackingFinished(trip: TripTiming): boolean {
  return trip.status === "completed" || !!trip.ready_at;
}

/** A saved tab choice only applies within the current packing stage. */
export function getTripSection(
  trip: TripTiming,
  selected: TripSection | null = null,
  now = new Date(),
): TripSection {
  if (isPackingFinished(trip)) return selected === "kit" ? "kit" : "memories";
  if (selected === "plan" || selected === "pack") return selected;
  return isUpcomingTrip(trip, now) ? "plan" : "pack";
}
