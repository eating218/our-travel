"use client";

import { useCallback, useEffect, useState } from "react";
import type { RouteInput, SavedTransportRoute, TransportMode } from "../types/transport";

const STORAGE_KEY = "our-travel-transport-routes";
const SYNC_EVENT = "our-travel-transport-routes-updated";
const MODES: TransportMode[] = ["train", "subway", "shinkansen", "bus", "taxi", "walking", "other"];

type StoredRoutes = { version: 1; routes: SavedTransportRoute[] };

function isRoute(value: unknown): value is SavedTransportRoute {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  return typeof item.id === "string" &&
    (item.source === "manual" || item.source === "online") &&
    typeof item.origin === "string" && typeof item.destination === "string" &&
    MODES.includes(item.mode as TransportMode) &&
    typeof item.isFavorite === "boolean" &&
    typeof item.createdAt === "string" && typeof item.updatedAt === "string";
}

function readRoutes(): SavedTransportRoute[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") throw new Error("Invalid route storage");
    const data = parsed as Partial<StoredRoutes>;
    if (data.version !== 1 || !Array.isArray(data.routes) || !data.routes.every(isRoute)) {
      throw new Error("Unsupported or damaged route storage");
    }
    return data.routes;
  } catch (error) {
    console.error("讀取交通收藏失敗，原始資料保留在 localStorage：", error);
    throw error;
  }
}

function writeRoutes(routes: SavedTransportRoute[]): boolean {
  try {
    const payload: StoredRoutes = { version: 1, routes };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    window.dispatchEvent(new CustomEvent(SYNC_EVENT));
    return true;
  } catch (error) {
    console.error("儲存交通收藏失敗：", error);
    return false;
  }
}

export function useSavedRoutes() {
  const [routes, setRoutes] = useState<SavedTransportRoute[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const [storageError, setStorageError] = useState(false);

  const refresh = useCallback(() => {
    try {
      setRoutes(readRoutes());
      setStorageError(false);
    } catch {
      setStorageError(true);
    } finally {
      setIsLoaded(true);
    }
  }, []);

  useEffect(() => {
    refresh();
    window.addEventListener(SYNC_EVENT, refresh);
    const onStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY) refresh();
    };
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(SYNC_EVENT, refresh);
      window.removeEventListener("storage", onStorage);
    };
  }, [refresh]);

  function commit(updater: (current: SavedTransportRoute[]) => SavedTransportRoute[]): boolean {
    if (!isLoaded || storageError) return false;
    // 以 localStorage 最新資料為準，降低多元件同時修改時覆蓋舊資料的風險。
    try {
      const next = updater(readRoutes());
      return writeRoutes(next);
    } catch {
      setStorageError(true);
      return false;
    }
  }

  function addRoute(input: RouteInput): boolean {
    const origin = input.origin.trim();
    const destination = input.destination.trim();
    if (!origin || !destination) return false;
    const now = new Date().toISOString();
    const id = typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID() : `route-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    return commit((current) => [{ ...input, origin, destination, id, source: "manual", isFavorite: false, createdAt: now, updatedAt: now }, ...current]);
  }

  function updateRoute(id: string, input: RouteInput): boolean {
    if (!input.origin.trim() || !input.destination.trim()) return false;
    return commit((current) => current.map((route) => route.id === id
      ? { ...route, ...input, origin: input.origin.trim(), destination: input.destination.trim(), updatedAt: new Date().toISOString() }
      : route));
  }

  function deleteRoute(id: string): boolean {
    return commit((current) => current.filter((route) => route.id !== id));
  }

  function toggleFavorite(id: string): boolean {
    return commit((current) => current.map((route) => route.id === id
      ? { ...route, isFavorite: !route.isFavorite, updatedAt: new Date().toISOString() }
      : route));
  }

  function getRouteById(id: string) { return routes.find((route) => route.id === id) ?? null; }

  return { routes, isLoaded, storageError, addRoute, updateRoute, deleteRoute, toggleFavorite, getRouteById };
}
