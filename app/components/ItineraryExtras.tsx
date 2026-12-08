"use client";
import {useEffect,useState} from "react";
import {useExpenseData} from "../../hooks/useExpenseData";
import {emptyRoute,groupRoutes,numberOrNull} from "../../lib/groupTransport";
import type {TripItem} from "../../data/tripData";
import {buildTransportSegments,routePlace} from "../../lib/transportPlanner";
export const testItems: TripItem[] = [
 ["08:30","09:00","京都車站","京都駅","food"],
 ["10:00","11:00","嵐山竹林小徑","嵐山 竹林の小径","sightseeing"],
 ["11:15","12:15","天龍寺","天龍寺 京都","sightseeing"],
 ["12:30","13:30","嵐山午餐","嵐山商店街 京都","food"],
 ["13:45","14:30","渡月橋","渡月橋 京都","sightseeing"],
 ["15:30","16:30","金閣寺","金閣寺 京都","sightseeing"],
 ["18:00","19:30","京都車站晚餐","京都駅","food"],
].map(([startTime,endTime,name,mapQuery,type],i)=>({id:`demo-transport-v21-${i}`,startTime,endTime,name,type:type as TripItem['type'],detail:'測試行程',location:{name,mapQuery}}));
function useGroupSize(){const {loaded,members}=useExpenseData();return loaded&&members.length>0?members.length:9;}
function useLocalRecord<T extends object>(key:string,defaults:T){
 const [state,setState]=useState<{key:string;value:T;error:boolean}|null>(null);
 useEffect(()=>{function read(){try{const raw=localStorage.getItem(key);setState({key,value:raw?{...defaults,...JSON.parse(raw)}:defaults,error:false});}catch{setState({key,value:defaults,error:true});}}read();window.addEventListener('storage',read);return()=>window.removeEventListener('storage',read);},[key]);
 const ready=state?.key===key;const value=ready?state.value:defaults;
 function update(patch:Partial<T>){if(!ready)return;const next={...value,...patch};try{localStorage.setItem(key,JSON.stringify(next));setState({key,value:next,error:false});}catch{setState({key,value:next,error:true});}}
 return {value,update,ready,error:ready&&state.error};
}
type AutoRoute = {from:{coordinates:[number,number]};to:{coordinates:[number,number]};walk:{meters:number;minutes:number};drive:{meters:number;minutes:number}|null;walkingPreferred:boolean;checkedAt:string};
const requests = new Map<string,Promise<AutoRoute>>();
let queue: Promise<unknown> = Promise.resolve();
function fetchRoute(body:string) {
 const existing=requests.get(body); if(existing)return existing;
 const task=queue.then(async()=>{const res=await fetch('/api/transport-plan',{method:'POST',headers:{'Content-Type':'application/json'},body});const data=await res.json();if(!res.ok)throw new Error(data.error||'查詢失敗');return data as AutoRoute;});
 queue=task.catch(()=>undefined); requests.set(body,task); task.catch(()=>requests.delete(body));
 if(requests.size>100){const first=requests.keys().next().value;if(first!==undefined)requests.delete(first);}
 return task;
}
function useAutoRoute(body:string,enabled:boolean){
 const [attempt,setAttempt]=useState(0);
 const [state,setState]=useState<{body:string;attempt:number;data?:AutoRoute;error?:string}|null>(null);
 useEffect(()=>{if(!enabled)return;let active=true;fetchRoute(body).then(data=>{if(active)setState({body,attempt,data});},e=>{if(active)setState({body,attempt,error:e instanceof Error?e.message:'查詢失敗'});});return()=>{active=false;};},[body,enabled,attempt]);
 return {state:state?.body===body&&state.attempt===attempt?state:null,retry:()=>{requests.delete(body);setAttempt(n=>n+1);}};
}
export function SegmentCard({segment:s,date=''}:{segment:ReturnType<typeof buildTransportSegments>[number];date?:string}) {
 const people=useGroupSize();const key='our-travel-group-route-v22:'+JSON.stringify([date,s.id,s.origin,s.destination,s.from.endTime,s.to.startTime]);
 const {value}=useLocalRecord(key,emptyRoute);const origin=routePlace(s.from), destination=routePlace(s.to);
 const body=JSON.stringify({origin:origin.query,destination:destination.query,originCity:origin.city,destinationCity:destination.city,gap:s.gap});
 const enabled=Boolean(origin.query&&destination.query);
 const auto=useAutoRoute(body,enabled);const data=auto.state?.data;
 const effective={...value,walk:value.walk||String(data?.walk.minutes??''),taxi:value.taxi||String(data?.drive?.minutes??'')};
 const result=groupRoutes(effective,people,s.gap);
 const preferred=result.preferred;
 const fits=preferred?.time!=null&&(s.gap===null||preferred.time+preferred.buffer<=s.gap);
 const walking=preferred?.mode==='步行'&&preferred.time!=null&&preferred.time<=20&&fits;
 const transit=preferred?.mode==='電車／巴士'&&fits&&preferred.cost!==null;
 const taxi=preferred?.mode.startsWith('計程車')&&fits&&preferred.cost!==null;
 const mode=walking?'walking':transit?'transit':taxi?'driving':'transit';
 const confirmed=walking||transit||taxi;
 const start=data?.from?.coordinates?[...data.from.coordinates].reverse().join(','):s.origin;
 const end=data?.to?.coordinates?[...data.to.coordinates].reverse().join(','):s.destination;
 const href=`https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(start)}&destination=${encodeURIComponent(end)}&travelmode=${mode}`;
 const label=confirmed?`${walking?'步行':transit?'電車／巴士':preferred?.mode} 約 ${preferred?.time} 分鐘`:!enabled?'缺少景點位置':auto.state?.error?'交通查詢失敗':!data?'交通查詢中…':'大眾運輸 · 時間待確認';
 return <div className="relative ml-8 flex min-h-11 items-center gap-2 py-2 text-sm text-[#64794F]">
   <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5 shrink-0">
     {walking?<><circle cx="13" cy="4" r="2"/><path d="m7 21 3-7 3 2 2 5M10 14l2-6 3 4 4 1M12 8l-5 3-2 4"/></>:taxi?<><path d="m3 11 2-6h14l2 6v8H3zM3 11h18M6 19v2M18 19v2"/><path d="M6 15h2m8 0h2"/></>:<><rect x="5" y="3" width="14" height="15" rx="3"/><path d="M5 11h14M8 18l-2 3m10-3 2 3M8 14h1m6 0h1"/></>}
   </svg>
   <span className="min-w-0 flex-1">{label}</span>
   {auto.state?.error&&<button type="button" className="text-xs underline" onClick={auto.retry}>重試</button>}
   {start&&end&&<a className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#668CB5] hover:bg-[#E8EDF4]" href={href} target="_blank" rel="noopener noreferrer" aria-label="Google Maps 導航" title="Google Maps 導航"><svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" className="h-6 w-6"><path d="M12 1 23 12 12 23 1 12z"/><path d="M7 16v-6h8V7l5 5-5 5v-4H10v3z" fill="white"/></svg></a>}
 </div>;
}

function ManualBookingCard({item,date}:{item:TripItem;date:string}) {
 const key='our-travel-booking-v21:'+JSON.stringify([item.id,date,item.location?.mapQuery,item.location?.address,item.name,item.startTime]);
 const people=useGroupSize();
 const defaults={need:'unknown',status:'pending',note:'',ticket:'unknown',price:'',count:'0',source:''};
 const {value:record,update,ready,error}=useLocalRecord(key,defaults);
 if(item.type==='transport')return null;
 return <details className="mb-2 ml-8 rounded-xl border border-[#E8DFD1] bg-white p-2 text-xs text-[#8C5D00]"><summary className="cursor-pointer">🎫 {record.ticket==='paid'?'需購票 · ':record.ticket==='free'?'免費 · ':record.ticket==='partial'?'部分收費 · ':'門票待確認 · '}{({unknown:'預約需求待確認',required:'必須預約',recommended:'建議預約',none:'無須預約'} as Record<string,string>)[record.need]} · {record.status==='booked'?'已預約':record.status==='waiting'?'候補中':record.status==='none'?'不需預約':'尚未預約'}</summary><div className="mt-2 grid gap-2"><label>預約需求（手動確認）<select disabled={!ready} className="ml-2 rounded border p-1" value={record.need} onChange={e=>update({need:e.target.value})}><option value="unknown">待確認</option><option value="required">必須預約</option><option value="recommended">建議預約</option><option value="none">無須預約</option></select></label><label>我的預約狀態<select disabled={!ready} className="ml-2 rounded border p-1" value={record.status} onChange={e=>update({status:e.target.value})}><option value="pending">尚未預約</option><option value="booked">已預約</option><option value="waiting">候補中</option><option value="none">不需預約</option></select></label><label>門票需求<select disabled={!ready} value={record.ticket} onChange={e=>update({ticket:e.target.value})} className="ml-2 rounded border p-1"><option value="unknown">待查詢</option><option value="free">免費</option><option value="paid">付費</option><option value="partial">部分收費</option></select></label><label>每人票價 ¥<input disabled={!ready} type="number" min="0" className="ml-2 w-24 rounded border p-1" value={record.price} onChange={e=>update({price:e.target.value})}/></label><p>全團 {people} 人：{record.ticket==='free'?'¥0':numberOrNull(record.price)===null?'待確認':`約 ¥${numberOrNull(record.price)!*people}`}（同票種估算）</p><label>已購票／預約人數<input disabled={!ready} type="number" min="0" max={people} className="ml-2 w-20 rounded border p-1" value={record.count} onChange={e=>update({count:String(Math.min(people,Math.max(0,Math.floor(Number(e.target.value)||0))))})}/> / {people}</label><label>官方資料來源<input disabled={!ready} className="w-full rounded border p-2" value={record.source} onChange={e=>update({source:e.target.value})}/></label><a className="underline" target="_blank" rel="noopener noreferrer" href={`https://www.google.com/search?q=${encodeURIComponent((item.location?.mapQuery||item.name)+' 公式 入場料 予約')}`}>搜尋官方門票及預約資訊</a><textarea disabled={!ready} className="rounded border p-2" placeholder="預約編號、官方來源、備註" value={record.note} onChange={e=>update({note:e.target.value})}/>{error&&<p>本機儲存失敗</p>}</div></details>;
}


type PlaceInfo={ticket:string;need:string;price:string;group:string;hours:string;closed:string;lastEntry:string;conflict:string;diet:string;booking:string;sources:{url:string;title:string}[];queries:string[];checkedAt:string};
const placeRequests=new Map<string,Promise<PlaceInfo>>();
let placeQueue:Promise<unknown>=Promise.resolve();
function placeLookup(body:string){const old=placeRequests.get(body);if(old)return old;const task=placeQueue.then(async()=>{const r=await fetch('/api/place-info',{method:'POST',headers:{'Content-Type':'application/json'},body});const d=await r.json();if(!r.ok)throw new Error(d.error||'查詢失敗');return d as PlaceInfo;});placeQueue=task.catch(()=>undefined);placeRequests.set(body,task);return task;}
export function BookingCard({item,date}:{item:TripItem;date:string}){
 const people=useGroupSize();const body=JSON.stringify({name:item.location?.name||item.name,address:item.location?.address,query:item.location?.mapQuery,date,time:item.startTime,people,type:item.type});
 const [state,setState]=useState<{body:string;data?:PlaceInfo;error?:string}|null>(null);const [attempt,setAttempt]=useState(0);
 const key='our-travel-place-note-v31:'+body;const saved=useLocalRecord(key,{note:'',ticket:'unknown',need:'unknown'});
 const enabled=item.type!=='transport'&&Boolean(item.location?.name||item.location?.mapQuery)&&! /^(午餐|晚餐|早餐|自由活動)$/.test(item.name);
 useEffect(()=>{if(!enabled)return;let active=true;placeLookup(body).then(data=>{if(active)setState({body,data});},e=>{if(active)setState({body,error:e instanceof Error?e.message:'查詢失敗'});});return()=>{active=false;};},[body,enabled,attempt]);
 if(item.type==='transport')return null;
 const current=state?.body===body?state:null;const d=current?.data;
 const t:Record<string,string>={paid:'需購票',free:'免費',partial:'部分收費',unknown:'門票待確認'};const n:Record<string,string>={required:'必須預約',recommended:'建議預約',none:'無須預約',unknown:'預約待確認'};
 return <div className="ml-8 mb-2 text-xs text-[#8C5D00]"><details className="py-1"><summary className="cursor-pointer">🎫 {d?`${t[d.ticket]} · ${n[d.need]}`:saved.value.note?'有離線確認筆記':!enabled?'請確認具體景點／餐廳':current?.error||'門票及預約查詢中…'}</summary>
 {d&&<div className="mt-2 grid gap-1"><p>AI 搜尋摘要，請核對官方來源；未來日期可能變動。</p><p>成人票價：{d.price}</p><p>{people} 人團體：{d.group}</p><p>營業：{d.hours}；公休：{d.closed}</p><p>最後入場：{d.lastEntry}</p><p>行程檢查：{d.conflict}</p>{item.type==='food'&&<p>素食及五辛：{d.diet}</p>}<p>購票／預約：{d.booking}</p>{d.sources.map((s,i)=><a key={i} href={s.url} target="_blank" rel="noopener noreferrer" className="underline">搜尋來源：{s.title}</a>)}<p>查詢日期：{d.checkedAt.slice(0,10)}</p>{d.queries.map((q,i)=><a key={i} className="underline" href={'https://www.google.com/search?q='+encodeURIComponent(q)} target="_blank" rel="noopener noreferrer">Google 搜尋：{q}</a>)}</div>}
 {enabled&&<button type="button" className="underline my-2" onClick={()=>{placeRequests.delete(body);setState(null);setAttempt(x=>x+1);}}>重新查詢</button>}
 <textarea className="w-full rounded border p-2" disabled={!saved.ready} value={saved.value.note} onChange={e=>saved.update({note:e.target.value})} placeholder="自行核對官方網站後，記下票價、營業時間等供離線使用"/>{saved.error&&<p>本機儲存失敗</p>}
 </details><ManualBookingCard item={item} date={date}/></div>;
}
