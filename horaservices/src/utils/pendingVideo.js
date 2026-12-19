"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { BASE_URL } from "@/utils/apiconstants";

const STORE = "pending";

function run(mode, action) {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open("pendingVideos", 1);
    open.onupgradeneeded = () => open.result.createObjectStore(STORE);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction(STORE, mode);
      const req = action(tx.objectStore(STORE));
      tx.oncomplete = () => { db.close(); resolve(req.result); };
      tx.onabort = () => { db.close(); reject(tx.error); };
    };
  });
}

export const savePending = (id, data) =>
  run("readwrite", (s) => s.put({ createdAt: Date.now(), ...data }, id));
export const getPending = (id) => run("readonly", (s) => s.get(id));
export const removePending = (id) => run("readwrite", (s) => s.delete(id));
export const updatePending = async (id, changes) => {
  const old = await getPending(id);
  if (old) await savePending(id, { ...old, ...changes });
};

/*
  Flow:
  1. Submit ke baad local preview (bg video + overlay) dikhta hai -> `pending`.
  2. Backend video bana ke URL de de to `ready = true` aur `videoUrl` set hota hai,
     lekin `pending` HATAYA NAHI JAATA -> screen par koi swap / blink nahi.
  3. Swap (commit) tabhi hota hai jab user template se door ho:
     - template viewport se bahar gaya (scroll), ya
     - screen chhod di (unmount).
     Tab tak backend video preload ho chuki hoti hai, isliye wapas aane par blank nahi dikhta.
*/
export function usePendingVideo(eventId, token) {
  const [pending, setPending] = useState(null);
  const [videoUrl, setVideoUrl] = useState("");
  const [ready, setReady] = useState(false);
  const [imageOnly, setImageOnly] = useState(false); // last submit image template tha
  const [checkedId, setCheckedId] = useState(null);
  const readyRef = useRef(false);

  useEffect(() => {
    setPending(null);
    setVideoUrl("");
    setReady(false);
    readyRef.current = false;
    setImageOnly(false);
    if (!eventId) return;

    let timer;
    let stopped = false;

    const check = async () => {
      try {
        const local = await getPending(eventId);
        if (stopped) return;

        setCheckedId(eventId);

        if (!local || local.type === "image") {
          setPending(null);
          setImageOnly(local?.type === "image");
          return;
        }

        // same submission ho to same object rakho, warna overlay blink karega
        setPending((prev) =>
          prev &&
          prev.createdAt === local.createdAt &&
          prev.failed === local.failed
            ? prev
            : local,
        );

        if (local.failed) return;

        if (local.uploaded) {
          const res = await fetch(
            `${BASE_URL}/api/customer/event/event-invites/${eventId}`,
            { headers: { Authorization: token || "" }, cache: "no-store" },
          );
          if (!res.ok) throw new Error(`Status ${res.status}`);

          const { data } = await res.json();
          if (stopped) return;

          const url = data?.externalTemplateVideoUrl;
          // backend ne URL clear kar di: ab jo bhi URL aaye wo nayi hai
          if (!url && local.oldUrl) await updatePending(eventId, { oldUrl: "" });
          if (url && url !== local.oldUrl) {
            // Video ready. pending ko yahin rehne do (swap nahi), bas batao ki ready hai.
            readyRef.current = true;
            setVideoUrl(url);
            setReady(true);
            return; // polling band
          }
        }
      } catch (err) {
        if (!stopped) setCheckedId(eventId);
        console.warn("video check failed, retrying", err);
      }
      if (!stopped) timer = setTimeout(check, 4000);
    };

    check();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [eventId, token]);

  // Local preview hatao aur backend video par jao. Sirf tab jab user ko swap dikhe nahi.
  const commit = useCallback(async () => {
    if (!readyRef.current || !eventId) return;
    readyRef.current = false;
    await removePending(eventId).catch(() => {});
    setPending(null);
  }, [eventId]);

  // User screen chhod de to local record saaf karo, agli baar seedha backend video aayegi
  useEffect(
    () => () => {
      if (readyRef.current && eventId) removePending(eventId).catch(() => {});
    },
    [eventId],
  );

  return {
    pending,
    videoUrl,
    ready,
    commit,
    imageOnly,
    checked: !eventId || checkedId === eventId,
  };
}