'use client';
import {useState, useRef, useEffect} from 'react';
import type {PlaceIdentity} from "../../data/tripData";
export type {PlaceIdentity} from "../../data/tripData";
type Candidate = Omit<PlaceIdentity,'confirmedAt'>;
export default function PlaceSearch({name,address,identity,onSelect}:{name:string;address:string;identity?:PlaceIdentity;onSelect:(p:PlaceIdentity)=>void}) {
 const [advanced,setAdvanced]=useState(false);
 const [country,setCountry]=useState(identity?.country || 'jp');
 const [region,setRegion]=useState(identity?.region || '');
 const [query,setQuery]=useState('');
 const [results,setResults]=useState<Candidate[]>([]);
 const [message,setMessage]=useState('');
 const [loading,setLoading]=useState(false);
 const request=useRef<AbortController|null>(null);
 useEffect(()=>{request.current?.abort();setResults([]);setLoading(false);setMessage('');return ()=>request.current?.abort();},[name,address,country,region,query]);
 async function search(){
  if (!navigator.onLine){setMessage('目前離線，可手動儲存');return;}
  request.current?.abort(); const controller=new AbortController();request.current=controller;
  setLoading(true);setResults([]);setMessage('');
  try {const res=await fetch('/api/place-search',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:query.trim()||name.trim(),region:region.trim(),country:country.trim()}),signal:controller.signal});const data=await res.json();if(!res.ok)throw new Error(data.error||'搜尋失敗');if(controller.signal.aborted)return;setResults(data.results);if(!data.results.length)setMessage('找不到候選地點，請試日文名稱或調整地區');}
  catch(e){if(!controller.signal.aborted)setMessage(e instanceof Error?e.message:'搜尋失敗');}finally{if(!controller.signal.aborted)setLoading(false);}
 }
 return <div className="mt-2 space-y-2 text-sm">
 <div className="flex items-center justify-between gap-2"><p className="text-xs text-slate-500">{identity?'✓ 已確認地點':'尚未確認，可直接儲存'}</p><button type="button" disabled={loading||!(query.trim()||name.trim())} onClick={search} className="shrink-0 rounded-xl bg-amber-900 px-3 py-2 text-white disabled:opacity-50">{loading?'搜尋中…':identity?'重新搜尋':'搜尋地點'}</button></div>
 {identity&&<p className="text-xs text-slate-600">{identity.name} — {identity.address}</p>}
 <button type="button" aria-expanded={advanced} onClick={()=>setAdvanced(!advanced)} className="text-xs text-amber-900 underline">{advanced?'收起搜尋條件':'調整搜尋條件（地區／別名）'}</button>
 {advanced&&<div className="space-y-2 rounded-xl bg-amber-50 p-3"><div className="grid grid-cols-2 gap-2"><label>國家代碼<input className="w-full rounded-lg border bg-white p-2" value={country} onChange={e=>setCountry(e.target.value)} placeholder="jp" maxLength={2}/></label><label>縣市／地區<input className="w-full rounded-lg border bg-white p-2" value={region} onChange={e=>setRegion(e.target.value)} placeholder="京都府、大阪市"/></label></div><input className="w-full rounded-lg border bg-white p-2" value={query} onChange={e=>setQuery(e.target.value)} placeholder="其他搜尋名稱（日文／英文）"/></div>}
 {message&&<p role="status">{message}</p>}
 {results.map(p=><div key={p.id} className="rounded-xl border bg-white p-3"><p className="font-bold">{p.name}</p><p>{p.address}</p><p className="text-xs">{p.region} {p.city} · {p.kind}</p><a className="underline" target="_blank" rel="noopener noreferrer" href={`https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lon}`}>確認地圖 ↗</a><button type="button" className="mt-2 block w-full rounded-lg bg-amber-100 p-2" onClick={()=>{onSelect({...p,confirmedAt:new Date().toISOString()});setResults([]);}}>選擇此地點</button></div>)}
 {(results.length>0||identity||advanced)&&<p className="text-xs text-slate-500">地點資料：<a className="underline" href="https://www.geoapify.com/" target="_blank" rel="noreferrer">Geoapify</a> · <a className="underline" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a></p>}</div>;
}
