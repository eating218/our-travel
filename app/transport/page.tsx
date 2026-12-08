"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useCustomItinerary } from "../../hooks/useCustomItinerary";
import { useTripSettings } from "../../hooks/useTripSettings";
import { createDerivedDays, resolveItineraryDay } from "../../lib/itineraryUtils";
import { SegmentCard } from "../components/ItineraryExtras";
import { buildTransportSegments } from "../../lib/transportPlanner";
import { useSavedRoutes } from "../../hooks/useSavedRoutes";
import type { RouteInput, SavedTransportRoute, TransportMode } from "../../types/transport";

const modeOptions: { value: TransportMode; label: string }[] = [
  { value: "train", label: "🚆 電車" },
  { value: "subway", label: "🚇 地鐵" },
  { value: "shinkansen", label: "🚄 新幹線" },
  { value: "bus", label: "🚌 巴士" },
  { value: "taxi", label: "🚕 計程車" },
  { value: "walking", label: "🚶 步行" },
  { value: "other", label: "🚏 其他" },
];

const initialForm = { origin: "", destination: "", mode: "train" as TransportMode, duration: "", fare: "", notes: "" };
type FormState = typeof initialForm;

function toForm(route: SavedTransportRoute): FormState {
  return { origin: route.origin, destination: route.destination, mode: route.mode,
    duration: route.durationMinutes?.toString() ?? "", fare: route.fareJPY?.toString() ?? "", notes: route.notes ?? "" };
}

function toInput(form: FormState): RouteInput {
  return {
    origin: form.origin.trim(), destination: form.destination.trim(), mode: form.mode,
    durationMinutes: form.duration === "" ? undefined : Number(form.duration),
    fareJPY: form.fare === "" ? undefined : Number(form.fare),
    notes: form.notes.trim() || undefined,
  };
}

export default function TransportPage() {
  const { routes, isLoaded, storageError, addRoute, updateRoute, deleteRoute, toggleFavorite } = useSavedRoutes();
  const [form, setForm] = useState<FormState>(initialForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [tab, setTab] = useState<"plan" | "routes" | "guide" | "search">("plan");
  const [queryOrigin, setQueryOrigin] = useState("");
  const [queryDestination, setQueryDestination] = useState("");

  const itinerary = useCustomItinerary();
  const { settings, loaded: settingsLoaded } = useTripSettings();
  const [selectedDay, setSelectedDay] = useState(1);
  const [preference, setPreference] = useState("easy");
  const days = createDerivedDays(settings.startDate, settings.endDate);
  const baseDay = days.find(d => d.day === selectedDay) ?? days[0];
  const day = baseDay ? resolveItineraryDay(baseDay, itinerary.customItemsByDay, itinerary.baseItemOverrides, itinerary.hiddenBaseItemIds) : null;
  const segments = day ? buildTransportSegments(day) : [];

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form.origin.trim() || !form.destination.trim()) { setMessage("請填寫起點與終點"); return; }
    if ((form.duration !== "" && (!Number.isInteger(Number(form.duration)) || Number(form.duration) < 0)) ||
        (form.fare !== "" && (!Number.isInteger(Number(form.fare)) || Number(form.fare) < 0))) {
      setMessage("時間與日圓費用請輸入非負整數"); return;
    }
    const success = editingId ? updateRoute(editingId, toInput(form)) : addRoute(toInput(form));
    if (!success) { setMessage("儲存失敗，請確認瀏覽器儲存空間"); return; }
    setForm(initialForm);
    setEditingId(null);
    setMessage(editingId ? "路線已更新" : "路線已新增");
  }

  function startEdit(route: SavedTransportRoute) {
    setForm(toForm(route)); setEditingId(route.id); setMessage(""); setTab("routes");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function remove(route: SavedTransportRoute) {
    if (!window.confirm(`確定刪除「${route.origin} → ${route.destination}」嗎？`)) return;
    setMessage(deleteRoute(route.id) ? "路線已刪除" : "刪除失敗");
    if (editingId === route.id) { setEditingId(null); setForm(initialForm); }
  }

  const inputClass = "mt-1 w-full rounded-xl border border-[#E8DFD1] bg-[#FFFCF6] px-3 py-2.5 text-sm text-[#3E3A39] outline-none focus:border-[#C69A3C]";

  return (
    <main className="min-h-screen bg-[#FFFCF6] pb-20 text-[#3E3A39]">
      <div className="mx-auto max-w-md px-5 pt-7">
        <header className="flex items-center gap-4">
          <Link href="/" aria-label="返回首頁" className="rounded-full border border-[#E8DFD1] bg-white px-3 py-2">‹</Link>
          <div><p className="text-[10px] font-bold tracking-[0.24em] text-[#8C5D00]">OUR TRAVEL</p><h1 className="text-2xl font-bold">🚆 日本交通</h1></div>
        </header>
        <p className="mt-3 text-xs leading-6 text-[#938B82]">先收藏路線，旅途中即使斷網也能查看已儲存的資訊。</p>

        <div className="mt-5 grid grid-cols-4 gap-2" role="tablist" aria-label="交通功能">
          {([{ key: "plan", label: "行程推薦" }, { key: "routes", label: "我的路線" }, { key: "guide", label: "交通指南" }, { key: "search", label: "線上查詢" }] as const).map((item) => (
            <button key={item.key} type="button" role="tab" aria-selected={tab === item.key} onClick={() => setTab(item.key)}
              className={`rounded-xl border px-2 py-3 text-xs font-bold ${tab === item.key ? "border-[#D6B878] bg-[#FFF2D9]" : "border-[#E8DFD1] bg-white"}`}>{item.label}</button>
          ))}
        </div>

        {tab === "plan" && <section className="mt-5 space-y-3">
          <label className="block text-xs font-bold">推薦偏好（待 API 接入後生效）<select className={inputClass} value={preference} onChange={e => setPreference(e.target.value)}><option value="easy">便利優先</option><option value="balanced">綜合推薦</option><option value="fast">時間優先</option><option value="cheap">省錢優先</option><option value="walk">散步優先</option></select></label>
          {!settingsLoaded || !itinerary.isLoaded ? <p>載入行程中…</p> : <>
            <div className="flex gap-2 overflow-x-auto pb-2">{days.map(d => <button type="button" key={d.day} onClick={() => setSelectedDay(d.day)} className={`shrink-0 rounded-xl px-3 py-2 text-xs font-bold ${day?.day === d.day ? "bg-[#F6D27A]" : "bg-white"}`}>DAY {d.day}<br/>{d.date.slice(5)}</button>)}</div>
            <p className="text-sm font-bold">{day?.title ?? "尚未建立日期"}</p>
            <p className="text-xs text-[#756B60]">{segments.length} 段待規劃交通。已安排的交通項目前後暫不自動連接；尚未加入住宿或航班時不推測起終點。</p>
            {segments.length === 0 && <p className="rounded-xl bg-white p-4 text-sm">目前沒有待規劃區段。<Link href="/itinerary" className="ml-2 text-[#8C5D00]">編輯行程 ›</Link></p>}
            {segments.map(s => <article key={s.id} className="rounded-2xl border border-[#E8DFD1] bg-white p-4 shadow-sm">
              <h3 className="text-sm font-bold">{s.from.name} → {s.to.name}</h3>
              <p className="mt-2 text-xs text-[#756B60]">{s.from.location?.name ?? "未設定地點"} → {s.to.location?.name ?? "未設定地點"}</p>
              <p className="mt-2 text-xs">{s.gap === null ? "行程空檔未知" : s.gap < 0 ? `行程重疊 ${-s.gap} 分鐘` : `行程空檔 ${s.gap} 分鐘`}（非車程）</p>
              <SegmentCard segment={s} date={day?.date}/>
              <button type="button" className="mt-2 w-full rounded-xl border border-[#E8DFD1] p-2 text-xs font-bold" onClick={() => { if (editingId && !window.confirm("放棄目前編輯？")) return; setEditingId(null); setMessage(""); setForm({...initialForm, origin: s.from.location?.name ?? s.from.name, destination: s.to.location?.name ?? s.to.name, mode: "other"}); setTab("routes"); }}>手動補充路線</button>
            </article>)}
          </>}
        </section>}

        {tab === "routes" && <>
          <section className="mt-5 rounded-2xl border border-[#E8DFD1] bg-white p-4 shadow-sm">
            <h2 className="font-bold">{editingId ? "✏️ 編輯交通路線" : "＋ 手動新增路線"}</h2>
            <form onSubmit={submit} className="mt-3 space-y-3">
              <label className="block text-xs font-semibold">起點<input className={inputClass} value={form.origin} maxLength={100} onChange={(e) => setForm({ ...form, origin: e.target.value })} placeholder="例如：京都站" required /></label>
              <label className="block text-xs font-semibold">終點<input className={inputClass} value={form.destination} maxLength={100} onChange={(e) => setForm({ ...form, destination: e.target.value })} placeholder="例如：大阪站" required /></label>
              <label className="block text-xs font-semibold">交通方式<select className={inputClass} value={form.mode} onChange={(e) => setForm({ ...form, mode: e.target.value as TransportMode })}>{modeOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-xs font-semibold">時間（分鐘）<input className={inputClass} type="number" min="0" step="1" value={form.duration} onChange={(e) => setForm({ ...form, duration: e.target.value })} placeholder="選填" /></label>
                <label className="block text-xs font-semibold">費用（日圓）<input className={inputClass} type="number" min="0" step="1" value={form.fare} onChange={(e) => setForm({ ...form, fare: e.target.value })} placeholder="選填" /></label>
              </div>
              <label className="block text-xs font-semibold">備註<textarea className={inputClass} rows={3} maxLength={1000} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="月台、轉乘提醒、車票資訊…" /></label>
              <div className="flex gap-2">
                <button disabled={!isLoaded || storageError} type="submit" className="flex-1 rounded-xl bg-[#D9ECC6] px-3 py-3 text-sm font-bold disabled:opacity-50">{editingId ? "儲存修改" : "新增路線"}</button>
                {editingId && <button type="button" onClick={() => { setEditingId(null); setForm(initialForm); setMessage(""); }} className="rounded-xl border border-[#E8DFD1] px-4 text-sm">取消</button>}
              </div>
            </form>
            {message && <p role="status" className="mt-3 text-xs text-[#8C5D00]">{message}</p>}
            {storageError && <p role="alert" className="mt-3 text-xs text-red-600">收藏資料格式異常，為避免覆蓋舊資料已暫停修改。請先備份瀏覽器資料。</p>}
          </section>

          <section className="mt-6">
            <h2 className="font-bold">我的路線 <span className="text-xs font-normal text-[#938B82]">{isLoaded ? `${routes.length} 筆` : "載入中…"}</span></h2>
            <div className="mt-3 space-y-3">
              {isLoaded && routes.length === 0 && <div className="rounded-2xl border border-[#E8DFD1] bg-white p-5 text-center text-sm text-[#938B82]">尚未建立路線，先新增第一筆交通筆記吧！</div>}
              {[...routes].sort((a, b) => Number(b.isFavorite) - Number(a.isFavorite)).map((route) => (
                <article key={route.id} className="rounded-2xl border border-[#E8DFD1] bg-white p-4 shadow-sm">
                  <div className="flex items-start justify-between gap-2"><h3 className="text-sm font-bold">{route.origin} → {route.destination}</h3><button type="button" aria-label={route.isFavorite ? "取消最愛" : "加入最愛"} onClick={() => setMessage(toggleFavorite(route.id) ? "收藏狀態已更新" : "更新失敗")} className="text-xl">{route.isFavorite ? "★" : "☆"}</button></div>
                  <p className="mt-2 text-xs text-[#756B60]">{modeOptions.find((item) => item.value === route.mode)?.label ?? "交通"}{route.durationMinutes !== undefined ? ` · ${route.durationMinutes} 分鐘` : ""}{route.fareJPY !== undefined ? ` · ¥${route.fareJPY.toLocaleString()}` : ""}</p>
                  {route.notes && <p className="mt-2 whitespace-pre-wrap text-xs leading-5 text-[#756B60]">{route.notes}</p>}
                  <p className="mt-2 text-[10px] text-[#938B82]">{route.source === "manual" ? "手動建立" : "線上收藏"} · 已保存在本機</p>
                  <div className="mt-3 flex gap-2"><button type="button" onClick={() => startEdit(route)} className="rounded-lg bg-[#EDF5E7] px-4 py-2 text-xs font-bold">編輯</button><button type="button" onClick={() => remove(route)} className="rounded-lg bg-[#FFF0F2] px-4 py-2 text-xs font-bold">刪除</button></div>
                </article>
              ))}
            </div>
          </section>
        </>}

        {tab === "guide" && <section className="mt-5 space-y-3">
          {[
            { title: "🚆 電車・地鐵", body: "搭車前確認路線名稱、方向、停靠站與月台。普通、快速及特急列車的停靠站可能不同。" },
            { title: "🚌 巴士", body: "各地巴士的上下車門、付費時機可能不同，請以車內與站牌公告為準。" },
            { title: "💳 交通 IC 卡", body: "可使用的交通卡與適用區域依營運業者而異；跨區、特急與部分路線可能需另外購票。" },
            { title: "🎫 車票・周遊券", body: "購買前確認有效日期、涵蓋路線、是否需另付特急費，以及退票規則。" },
          ].map((guide) => <article key={guide.title} className="rounded-2xl border border-[#E8DFD1] bg-white p-4"><h2 className="font-bold">{guide.title}</h2><p className="mt-2 text-sm leading-6 text-[#756B60]">{guide.body}</p></article>)}
          <Link href="/japanese" className="block rounded-xl bg-[#FFF2D9] p-4 text-center text-sm font-bold">前往旅遊日語（選擇交通分類） ›</Link>
        </section>}

        {tab === "search" && <section className="mt-5 rounded-2xl border border-[#E8DFD1] bg-white p-4">
          <h2 className="font-bold">🔎 線上路線查詢</h2>
          <p className="mt-2 text-xs leading-5 text-[#938B82]">第二階段才會接入合法授權的交通資料 API。目前不會顯示虛構的班次、票價或轉乘資訊。</p>
          <label className="mt-4 block text-xs font-semibold">起點<input className={inputClass} value={queryOrigin} onChange={(e) => setQueryOrigin(e.target.value)} placeholder="例如：京都站" /></label>
          <label className="mt-3 block text-xs font-semibold">終點<input className={inputClass} value={queryDestination} onChange={(e) => setQueryDestination(e.target.value)} placeholder="例如：大阪站" /></label>
          <button type="button" disabled className="mt-4 w-full rounded-xl bg-[#E8DFD1] py-3 text-sm font-bold text-[#938B82]">路線查詢（待第二階段開放）</button>
        </section>}
      </div>
    </main>
  );
}
