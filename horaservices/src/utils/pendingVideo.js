"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { BASE_URL } from "@/utils/apiconstants";

const STORE = "pending";
const MAX_WAIT_MS = 10 * 60 * 1000; // itni der baad polling band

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
  1. Submit ke baad local preview dikhta hai -> `pending`.
  2. Video ban jaye to `ready = true`, lekin swap (commit) tabhi jab user template se door ho.
  3. Polling band: video mil gayi, server ne "failed" bola, ya 10 minute ho gaye.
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
    const startedAt = Date.now();

    // har 15s par check
    const next = () => {
      if (stopped || Date.now() - startedAt > MAX_WAIT_MS) return;
      timer = setTimeout(check, 15000);
    };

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

        // tab hidden ho to API mat chalao
        if (local.uploaded && !document.hidden) {
          const res = await fetch(
            `${BASE_URL}/api/customer/event/event-invites/${eventId}`,
            { headers: { Authorization: token || "" }, cache: "no-store" },
          );
          if (!res.ok) throw new Error(`Status ${res.status}`);

          const { data } = await res.json();
          if (stopped) return;

          if (data?.externalTemplateVideoStatus === "failed") {
            await updatePending(eventId, { failed: true });
            return; // polling band
          }

          const url = data?.externalTemplateVideoUrl;
          // backend ne URL clear kar di: ab jo bhi URL aaye wo nayi hai
          if (!url && local.oldUrl) await updatePending(eventId, { oldUrl: "" });
          if (url && url !== local.oldUrl) {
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
      next();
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