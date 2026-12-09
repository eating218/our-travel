'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {useCustomItinerary} from '../../hooks/useCustomItinerary';
import {useTripSettings} from '../../hooks/useTripSettings';
import {createDerivedDays,resolveItineraryDay} from '../../lib/itineraryUtils';
export default function BookingReminder(){
 const {loaded,settings}=useTripSettings();const it=useCustomItinerary();const [counts,setCounts]=useState({bookings:0,unknown:0});
 useEffect(()=>{if(!loaded||!it.isLoaded)return;function read(){let bookings=0,unknown=0;try{for(const day of createDerivedDays(settings.startDate,settings.endDate)){for(const item of resolveItineraryDay(day,it.customItemsByDay,it.baseItemOverrides,it.hiddenBaseItemIds).items){if(item.type==='transport')continue;const key='our-travel-booking-v21:'+JSON.stringify([item.id,day.date,item.location?.mapQuery,item.location?.address,item.name,item.startTime]);const r=JSON.parse(localStorage.getItem(key)||'{}');const identity={name:item.location?.name||item.name,address:item.location?.address,query:item.location?.mapQuery,date:day.date,time:item.startTime,type:item.type};const cached=JSON.parse(localStorage.getItem('our-travel-place-cache-v315a:'+JSON.stringify(identity))||'{}');const need=['required','recommended','none'].includes(cached.need)?cached.need:r.need;if(['booked','none'].includes(r.status))continue;if(['required','recommended'].includes(need))bookings++;else if(need!=='none')unknown++;}}setCounts({bookings,unknown});}catch{}}read();window.addEventListener('storage',read);window.addEventListener('focus',read);return()=>{window.removeEventListener('storage',read);window.removeEventListener('focus',read);};},[loaded,it.isLoaded,it.customItemsByDay,it.baseItemOverrides,it.hiddenBaseItemIds,settings.startDate,settings.endDate]);
 if(!loaded||!it.isLoaded)return null;
 return <Link href="/itinerary" className="my-3 block rounded-xl border border-[#E8DFD1] bg-[#F5F0E7] p-3 text-sm text-[#8C5D00]">🎫 待預約 {counts.bookings} · 待確認 {counts.unknown}　›</Link>;
}
