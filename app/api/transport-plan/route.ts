import { NextRequest, NextResponse } from 'next/server';

type Point = { name: string; coordinates: [number, number] };
const base = 'https://api.heigit.org/openrouteservice';
const geocodeBase = 'https://api.heigit.org/pelias/v1';
async function locate(query: string, key: string, city: string): Promise<Point> {
  const url = new URL(geocodeBase + '/search');
  url.search = new URLSearchParams({ text: query, 'boundary.country': 'JPN', size: '10' }).toString();
  const res = await fetch(url, { headers: { Authorization: key }, cache: 'no-store', signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(`GEOCODE_${res.status}`);
  const data = await res.json();
  const norm = (v: unknown) => String(v ?? '').normalize('NFKC').toLowerCase().replace(/[\s-]/g, '');
  const aliases: Record<string,string[]> = { '京都': ['kyoto-shi','kyoto city','京都市'], '大阪': ['osaka-shi','osaka city','大阪市'] };
  const matches = (Array.isArray(data.features) ? data.features : []).filter((f: any) => {
    const p = f.properties ?? {};
    const c = f.geometry?.coordinates;
    const names = [p.name, String(p.label ?? '').split(',')[0]];
    const locality = [p.locality,p.localadmin,p.county,p.label].map(norm).join(' ');
    return ['venue','address','street'].includes(p.layer) && names.some(n => norm(n) === norm(query)) && (!city || (aliases[city] ?? [city]).some(n => locality.includes(norm(n)))) && Array.isArray(c) && c.length === 2 && c.every(Number.isFinite);
  });
  if (!matches.length) throw new Error('PLACE_NOT_FOUND');
  const c = matches[0].geometry.coordinates;
  if (matches.some((f: any) => Math.hypot(f.geometry.coordinates[0]-c[0],f.geometry.coordinates[1]-c[1]) > 0.002)) throw new Error('PLACE_AMBIGUOUS');
  return {name: matches[0].properties.label || query, coordinates: [c[0],c[1]]};
}
async function directions(from: Point, to: Point, profile: string, key: string) {
  const res = await fetch(`${base}/v2/directions/${profile}/json`, { method: 'POST', headers: { Authorization: key, 'Content-Type': 'application/json' }, body: JSON.stringify({ coordinates: [from.coordinates, to.coordinates] }), cache: 'no-store', signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`ORS_${res.status}`);
  const data = await res.json();
  const s = data.routes?.[0]?.summary;
  if (!Number.isFinite(s?.distance) || !Number.isFinite(s?.duration)) throw new Error('ROUTE_NOT_FOUND');
  return { meters: Math.round(s.distance), minutes: Math.ceil(s.duration / 60) };
}
export async function POST(request: NextRequest) {
  const key = process.env.ORS_API_KEY;
  if (!key) return NextResponse.json({ error: '尚未設定 ORS_API_KEY' }, { status: 503 });
  try {
    const body = await request.json();
    const origin = typeof body?.origin === 'string' ? body.origin.trim() : '';
    const destination = typeof body?.destination === 'string' ? body.destination.trim() : '';
    if (!origin || !destination || origin.length > 250 || destination.length > 250) return NextResponse.json({ error: '請提供有效的起點與終點' }, { status: 400 });
    const from = await locate(origin, key, typeof body.originCity === "string" ? body.originCity : "");
    const to = await locate(destination, key, typeof body.destinationCity === "string" ? body.destinationCity : "");
    const walk = await directions(from, to, 'foot-walking', key);
    const gap = typeof body.gap === 'number' && Number.isFinite(body.gap) ? body.gap : null;
    const walkingPreferred = walk.minutes <= 20 && (gap === null || walk.minutes + 5 <= gap);
    let drive = null;
    let driveError = false;
    if (!walkingPreferred) { try { drive = await directions(from, to, 'driving-car', key); } catch { driveError = true; } }
    return NextResponse.json({ from, to, walk, drive, driveError, walkingPreferred, checkedAt: new Date().toISOString(), source: 'openrouteservice / OpenStreetMap', transit: null, taxiFare: null });
  } catch (error) {
    const code = error instanceof Error ? error.message : '';
    const status = ['ORS_429','GEOCODE_429'].includes(code) ? 429 : ['PLACE_NOT_FOUND','PLACE_AMBIGUOUS','ROUTE_NOT_FOUND'].includes(code) ? 422 : 502;
    return NextResponse.json({ error: status === 429 ? 'ORS 查詢額度或速率受限，請稍後再試' : status === 422 ? '景點不明確或找不到路線，請確認名稱及城市' : 'ORS 查詢失敗，請確認金鑰及服務狀態', code }, { status });
  }
}
