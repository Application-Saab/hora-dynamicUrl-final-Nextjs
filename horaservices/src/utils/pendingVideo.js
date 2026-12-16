"use client";
import { useEffect, useState } from "react";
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

export function usePendingVideo(eventId, token) {
  const [pending, setPending] = useState(null);
  const [videoUrl, setVideoUrl] = useState("");
  const [imageOnly, setImageOnly] = useState(false); // last submit image template tha
  const [checkedId, setCheckedId] = useState(null);

  useEffect(() => {
    setPending(null);
    setVideoUrl("");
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
            await removePending(eventId);
            if (stopped) return;
            setVideoUrl(url);
            setPending(null);
            return;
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

  return { pending, videoUrl, imageOnly, checked: !eventId || checkedId === eventId };
}