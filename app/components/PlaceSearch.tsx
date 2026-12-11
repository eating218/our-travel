'use client';
import {useState, useRef, useEffect} from 'react';
import type {PlaceIdentity} from "../../data/tripData";
export type {PlaceIdentity} from "../../data/tripData";
type Candidate = Omit<Extract<PlaceIdentity,{provider:'geoapify'}>,'confirmedAt'>;
function maps(q:string){return 'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(q);}
function validLink(value:string){try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&((u.hostname==='maps.app.goo.gl'&&u.pathname.length>1)||(u.hostname==='www.google.com'&&u.pathname.startsWith('/maps/'))||(u.hostname==='maps.google.com'));}catch{return false;}}
export default function PlaceSearch({name,address,identity,onSelect}:{name:string;address:string;identity?:PlaceIdentity;onSelect:(p:PlaceIdentity)=>void}) {
 const [advanced,setAdvanced]=useState(false);
 const [fallback,setFallback]=useState(false);
 const [manualAddress,setManualAddress]=useState(address);
 const [link,setLink]=useState('');
 const [more,setMore]=useState(false);
 const [addressMode,setAddressMode]=useState(false);
 const [country,setCountry]=useState(identity?.country || 'jp');
 const [region,setRegion]=useState(identity?.region || '');
 const [query,setQuery]=useState('');
 const [results,setResults]=useState<Candidate[]>([]);
 const [message,setMessage]=useState('');
 const [loading,setLoading]=useState(false);
 const request=useRef<AbortController|null>(null);
 useEffect(()=>{request.current?.abort();setResults([]);setLoading(false);setMessage('');return ()=>request.current?.abort();},[name,address,country,region,query]);
 async function search(byAddress=false){
  if (!navigator.onLine){setMessage('目前離線，可手動儲存');return;}
  request.current?.abort(); const controller=new AbortController();request.current=controller;
  setLoading(true);setResults([]);setMessage('');setMore(false);setAddressMode(byAddress);
  try {const res=await fetch('/api/place-search',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:byAddress?manualAddress.trim():query.trim()||name.trim(),region:byAddress?'':region.trim(),country:country.trim()}),signal:controller.signal});const data=await res.json();if(!res.ok)throw new Error(data.error||'搜尋失敗');if(controller.signal.aborted)return;setResults(data.results);if(!data.results.length){setMessage('找不到候選地點，可改用地址或手動確認');setFallback(true);}}
  catch(e){if(!controller.signal.aborted){setMessage(e instanceof Error?e.message:'搜尋失敗');setFallback(true);}}finally{if(!controller.signal.aborted)setLoading(false);}
 }
 return <div className="mt-2 space-y-2 text-sm">
 <div className="flex items-center justify-between gap-2"><p className="text-xs text-slate-500">{identity?(identity.provider==='manual'?'✓ 手動確認地點':identity.kind==='address-match'?'✓ 已確認地址（店家未核實）':'✓ 已確認地點'):'尚未確認，可直接儲存'}</p><button type="button" disabled={loading||!(query.trim()||name.trim())} onClick={()=>search()} className="shrink-0 rounded-xl bg-amber-900 px-3 py-2 text-white disabled:opacity-50">{loading?'搜尋中…':identity?'重新搜尋':'搜尋地點'}</button></div>
 {identity&&<p className="text-xs text-slate-600">{identity.name} — {identity.address}</p>}
 <button type="button" aria-expanded={advanced} onClick={()=>setAdvanced(!advanced)} className="text-xs text-amber-900 underline">{advanced?'收起搜尋條件':'調整搜尋條件（地區／別名）'}</button>
 {advanced&&<div className="space-y-2 rounded-xl bg-amber-50 p-3"><div className="grid grid-cols-2 gap-2"><label>國家代碼<input className="w-full rounded-lg border bg-white p-2" value={country} onChange={e=>setCountry(e.target.value)} placeholder="jp" maxLength={2}/></label><label>縣市／地區<input className="w-full rounded-lg border bg-white p-2" value={region} onChange={e=>setRegion(e.target.value)} placeholder="京都府、大阪市"/></label></div><input className="w-full rounded-lg border bg-white p-2" value={query} onChange={e=>setQuery(e.target.value)} placeholder="其他搜尋名稱（日文／英文）"/></div>}
 {message&&<p role="status">{message}</p>}
 {results.slice(0,more?results.length:3).map(p=><div key={p.id} className="rounded-xl border border-amber-200 bg-white p-3"><div className="flex items-center gap-2"><div className="min-w-0 flex-1"><p className="font-bold">{p.name}</p><p className="text-xs text-amber-900">{p.region} {p.city}</p><p className="text-xs break-words">{p.address}</p></div><button type="button" className="shrink-0 rounded-lg bg-amber-100 px-3 py-2" onClick={()=>{onSelect({...p,...(addressMode?{name:name.trim(),kind:'address-match'}:{}),confirmedAt:new Date().toISOString()});setResults([]);setFallback(false);setMessage('');}}>選擇</button></div><a className="text-xs underline" target="_blank" rel="noopener noreferrer" href={maps(`${p.lat},${p.lon}`)}>確認地圖 ↗</a></div>)}
 {results.length>3&&<button type="button" className="text-xs underline" onClick={()=>setMore(!more)}>{more?'收起結果':`顯示更多（${results.length-3} 筆）`}</button>}
 {name.trim()&&<button type="button" className="block text-xs text-amber-900 underline" onClick={()=>{if(!fallback)setManualAddress(address);setFallback(!fallback);}}>{fallback?'收起地址備援':'找不到地點？使用地址／地圖連結'}</button>}
 {fallback&&<div className="space-y-2 rounded-xl bg-amber-50 p-3"><a className="block underline" target="_blank" rel="noopener noreferrer" href={maps([name,region,country==='jp'?'日本':country].filter(Boolean).join(' '))}>在 Google Maps 搜尋 ↗</a><label className="block">地址<textarea className="w-full rounded-lg border bg-white p-2" value={manualAddress} onChange={e=>{request.current?.abort();setLoading(false);setResults([]);setManualAddress(e.target.value);}} rows={2}/></label><button type="button" disabled={loading||!manualAddress.trim()} className="rounded-lg border bg-white p-2 disabled:opacity-50" onClick={()=>search(true)}>使用地址搜尋</button>{manualAddress.trim()&&<a className="ml-2 underline" href={maps(manualAddress)} target="_blank" rel="noopener noreferrer">查看 Google Maps ↗</a>}<label className="block">Google Maps 分享連結（選填）<input className="w-full rounded-lg border bg-white p-2" value={link} onChange={e=>setLink(e.target.value)}/></label>{link.trim()&&!validLink(link.trim())&&<p>請輸入有效的 Google Maps HTTPS 分享連結。</p>}<p className="text-xs">手動確認表示你已核對地點，不代表店家或座標經過 API 驗證。</p><button type="button" disabled={!name.trim()||!manualAddress.trim()||!!(link.trim()&&!validLink(link.trim()))} className="w-full rounded-lg bg-amber-100 p-2 disabled:opacity-50" onClick={()=>{request.current?.abort();setLoading(false);onSelect({id:'manual:'+crypto.randomUUID(),name:name.trim(),address:manualAddress.trim(),country:country.trim(),region:region.trim(),city:'',kind:'manual',provider:'manual',confirmedAt:new Date().toISOString(),...(link.trim()?{mapUrl:link.trim()}:{})});setFallback(false);setResults([]);setMessage('');}}>直接使用此地址（手動確認）</button></div>}
 {identity?.mapUrl&&validLink(identity.mapUrl)&&<a className="block text-xs underline" href={identity.mapUrl} target="_blank" rel="noopener noreferrer">開啟已儲存的 Google Maps 連結 ↗</a>}
 {(results.length>0||identity?.provider==='geoapify'||advanced)&&<p className="text-xs text-slate-500">地點資料：<a className="underline" href="https://www.geoapify.com/" target="_blank" rel="noreferrer">Geoapify</a> · <a className="underline" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a></p>}</div>;
}
