"use client";
import {useEffect,useState} from 'react';
import type {TripItem,SightseeingGuide} from '../../data/tripData';
const pending=new Map<string,Promise<SightseeingGuide>>();
const fields=['introduction','highlights','story','tips'] as const;
function valid(v:unknown):v is SightseeingGuide {return !!v&&typeof v==='object'&&fields.every(k=>typeof (v as SightseeingGuide)[k]==='string')&&fields.some(k=>!!(v as SightseeingGuide)[k].trim());}
function load(key:string){try{const v=JSON.parse(localStorage.getItem(key)||'null');return valid(v)?v:undefined;}catch{return undefined;}}
function lookup(key:string,name:string,address:string){const old=pending.get(key);if(old)return old;const p=(async()=>{const res=await fetch('/api/place-guide',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name,address}),signal:AbortSignal.timeout(60000)});const data=await res.json();if(!res.ok||!valid(data.result))throw new Error('未取得景點介紹');const g=Object.fromEntries(fields.map(k=>[k,data.result[k].trim()])) as SightseeingGuide;return g;})();pending.set(key,p);void p.then(()=>pending.delete(key),()=>pending.delete(key));return p;}
export default function PlaceGuideCard({item}:{item:TripItem}){
 const identity=item.location?.identity;const name=identity?.name||item.location?.name||item.name;const address=identity?.address||item.location?.address||'';
 const key='our-travel-guide-v318c:'+JSON.stringify([item.id,item.type,name,address,identity?.id]);
 const [guide,setGuide]=useState<SightseeingGuide|undefined>(item.guide);const [busy,setBusy]=useState(false);const [message,setMessage]=useState('');const [retry,setRetry]=useState(0);
 const enabled=item.type==='sightseeing';
 useEffect(()=>{if(!enabled)return;let active=true;const cached=load(key);const previous=cached||item.guide;setGuide(previous);if(retry===0&&(previous||!identity))return;if(!navigator.onLine){setMessage('目前離線，保留已有介紹');return;}setBusy(true);setMessage('');lookup(key,name,address).then(g=>{if(!active)return;const merged=Object.fromEntries(fields.map(k=>[k,g[k]||previous?.[k]||''])) as SightseeingGuide;setGuide(merged);try{localStorage.setItem(key,JSON.stringify(merged));setMessage('已儲存供離線閱讀');}catch{setMessage('已取得介紹，但本機儲存失敗');}},()=>{if(active)setMessage('介紹查詢失敗，可稍後重試');}).finally(()=>{if(active)setBusy(false);});return()=>{active=false;};},[key,enabled,retry,name,address,identity,item.guide]);
 if(!enabled)return null;
 return <details className="ml-8 rounded-2xl border border-[#E8DFD1] bg-white p-4 text-sm"><summary className="cursor-pointer font-bold text-[#8C5D00]">✨ AI 景點導覽 {busy?'（查詢中）':guide?'': '（尚無介紹）'}</summary><div className="mt-3 space-y-3">{guide&&fields.map((k,i)=><div key={k}><p className="font-bold">{['關於這裡','值得注意','小故事','參觀建議'][i]}</p><p className="whitespace-pre-wrap">{guide[k]||'待確認'}</p></div>)}<p className="text-xs text-slate-500">AI 參考介紹，非官方核實資訊。</p>{!identity&&<p className="text-xs">尚未確認地點，請核對名稱及地址後再查詢。</p>}{message&&<p role="status">{message}</p>}<button type="button" disabled={busy} className="text-[#8C5D00] underline disabled:opacity-50" onClick={()=>setRetry(n=>n+1)}>{busy?'查詢中…':guide?'更新介紹':'查詢景點介紹'}</button></div></details>;
}
