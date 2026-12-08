import type { TripDay, TripItem } from "../data/tripData";
function minutes(time?: string) {
  if (!time || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return null;
  const [h,m] = time.split(":").map(Number); return h*60+m;
}
export function placeQuery(item: TripItem) { return item.location?.mapQuery?.trim() || item.location?.address?.trim() || item.location?.name?.trim() || ""; }
export function buildTransportSegments(day: TripDay) {
  return day.items.slice(1).flatMap((to,index) => {
    const from = day.items[index];
    if (from.type === "transport" || to.type === "transport") return [];
    const origin = placeQuery(from), destination = placeQuery(to);
    if (origin && origin === destination) return [];
    const end = minutes(from.endTime), start = minutes(to.startTime);
    return [{ id: JSON.stringify([day.day,from.id,to.id]), from,to,origin,destination, gap: end === null || start === null ? null : start-end }];
  });
}

export function routePlace(item: TripItem) {
  const raw = placeQuery(item);
  const city = /京都/.test(raw + (item.location?.address ?? '')) ? '京都' : /大阪/.test(raw + (item.location?.address ?? '')) ? '大阪' : '';
  return { query: raw.replace(/\s+(京都|大阪)$/, '').trim(), city };
}
