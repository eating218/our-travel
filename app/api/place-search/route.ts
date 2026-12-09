import { NextRequest, NextResponse } from 'next/server';
let day = '', calls = 0, busy = false;
export async function POST(req: NextRequest) {
  const reply = (error: string, status: number) => NextResponse.json({error}, {status});
  const key = process.env.GEOAPIFY_API_KEY;
  if (!key) return reply('尚未設定地點搜尋金鑰', 503);
  let body; try { body = await req.json(); } catch { return reply('格式錯誤',400); }
  const name = typeof body?.name === 'string' ? body.name.trim() : '';
  const region = typeof body?.region === 'string' ? body.region.trim() : '';
  const country = typeof body?.country === 'string' ? body.country.toLowerCase() : '';
  if (!name || name.length > 150 || region.length > 150 || !/^[a-z]{2}$/.test(country)) return reply('請確認搜尋條件',400);
  const today = new Date().toISOString().slice(0,10);
  if (day !== today) { day = today; calls = 0; }
  if (busy || calls >= 100) return reply('搜尋暫時達到限制，請稍後再試',429);
  busy = true; calls++;
  try {
    const url = new URL('https://api.geoapify.com/v1/geocode/search');
    url.search = new URLSearchParams({text: [name,region].filter(Boolean).join(' '), filter: `countrycode:${country}`, limit:'8', lang:'ja', format:'json', apiKey:key}).toString();
    const res = await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(12000)});
    if (!res.ok) return reply('地點服務暫時無法使用',502);
    const data = await res.json();
    const results = (Array.isArray(data.results) ? data.results : []).flatMap((p: Record<string,unknown>) => {
      if (typeof p.place_id !== 'string' || typeof p.lat !== 'number' || typeof p.lon !== 'number' || !Number.isFinite(p.lat) || !Number.isFinite(p.lon) || typeof p.formatted !== 'string' || p.country_code !== country) return [];
      return [{id:p.place_id, name:typeof p.name === 'string' ? p.name : String(p.address_line1 || p.formatted), address:p.formatted, lat:p.lat, lon:p.lon, country, region:String(p.state || ''), city:String(p.city || p.town || ''), kind:String(p.result_type || ''), provider:'geoapify'}];
    });
    return NextResponse.json({results});
  } catch { return reply('搜尋失敗，仍可手動輸入',502); } finally { busy = false; }
}
