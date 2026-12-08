'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {useCustomItinerary} from '../../hooks/useCustomItinerary';
import {useTripSettings} from '../../hooks/useTripSettings';
import {useExpenseData} from '../../hooks/useExpenseData';
import {createDerivedDays,resolveItineraryDay} from '../../lib/itineraryUtils';
export default function BookingReminder(){
 const {loaded,settings}=useTripSettings();const it=useCustomItinerary();const group=useExpenseData();const [counts,setCounts]=useState({tickets:0,bookings:0,unknown:0});
 useEffect(()=>{if(!loaded||!it.isLoaded||!group.loaded)return;function read(){let tickets=0,bookings=0,unknown=0;try{for(const day of createDerivedDays(settings.startDate,settings.endDate)){for(const item of resolveItineraryDay(day,it.customItemsByDay,it.baseItemOverrides,it.hiddenBaseItemIds).items){if(item.type==='transport')continue;const key='our-travel-booking-v21:'+JSON.stringify([item.id,day.date,item.location?.mapQuery,item.location?.address,item.name,item.startTime]);const r=JSON.parse(localStorage.getItem(key)||'{}');if(r.ticket==='paid'&&Number(r.count||0)<group.members.length)tickets++;if(['required','recommended'].includes(r.need)&&!['booked','none'].includes(r.status))bookings++;if(!r.ticket||r.ticket==='unknown'||!r.need||r.need==='unknown')unknown++;}}setCounts({tickets,bookings,unknown});}catch{}}read();window.addEventListener('storage',read);window.addEventListener('focus',read);return()=>{window.removeEventListener('storage',read);window.removeEventListener('focus',read);};},[loaded,it.isLoaded,it.customItemsByDay,it.baseItemOverrides,it.hiddenBaseItemIds,settings.startDate,settings.endDate,group.loaded,group.members.length]);
 if(!loaded||!it.isLoaded||!group.loaded)return null;
 return <Link href="/itinerary" className="my-3 block rounded-xl border border-[#E8DFD1] bg-[#F5F0E7] p-3 text-sm text-[#8C5D00]">🎫 待購票 {counts.tickets} · 待預約 {counts.bookings} · 待確認 {counts.unknown}　›</Link>;
}
