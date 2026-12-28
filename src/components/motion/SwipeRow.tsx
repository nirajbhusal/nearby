"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { Hand, Share } from "lucide-react";
import { isSaved, toggleSaved, useSaved } from "@/lib/profile-store";
import type { SavedRecord } from "@/lib/local-profile";
import { hapticTick, shareOrCopy } from "@/lib/item-link";
import { showToast } from "@/lib/toast";

const USED_KEY = "nearby-swipe-used";
const SEEN_KEY = "nearby-swipe-hint-seen";
const USED_EVENT = "nearby-swipe-used";

type Drag = {
  x: number;
  y: number;
  t: number;
  pointerId: number;
  axis: "x" | "y" | null;
};

function markSwipeUsed() {
  try {
    localStorage.setItem(USED_KEY, "1");
    localStorage.setItem(SEEN_KEY, "1");
  } catch {
    /* private mode */
  }
  window.dispatchEvent(new Event(USED_EVENT));
}

function touchUi() {
  return window.matchMedia("(pointer: coarse)").matches || window.matchMedia("(max-width: 767px)").matches;
}

function subscribeTouch(onChange: () => void) {
  const coarse = window.matchMedia("(pointer: coarse)");
  const narrow = window.matchMedia("(max-width: 767px)");
  coarse.addEventListener("change", onChange);
  narrow.addEventListener("change", onChange);
  return () => {
    coarse.removeEventListener("change", onChange);
    narrow.removeEventListener("change", onChange);
  };
}

/** One line above a list. Touch screens only, and hidden after a swipe. */
export function SwipeHint() {
  const touch = useSyncExternalStore(subscribeTouch, touchUi, () => false);
  const [show, setShow] = useState(false);

  useEffect(() => {
    let hide = false;
    try {
      hide = localStorage.getItem(USED_KEY) === "1" || localStorage.getItem(SEEN_KEY) === "1";
      if (!hide) localStorage.setItem(SEEN_KEY, "1");
    } catch {
      return;
    }
    if (hide) return;
    const timer = window.setTimeout(() => setShow(true), 0);
    const onUsed = () => setShow(false);
    window.addEventListener(USED_EVENT, onUsed);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener(USED_EVENT, onUsed);
    };
  }, []);

  if (!show || !touch) return null;
  return <p className="swipe-hint">Swipe right if you&rsquo;re in, left to send it to friends.</p>;
}

export function SwipeRow({
  item,
  share,
  children,
}: {
  item: SavedRecord;
  share: { title: string; text?: string; url: string };
  children: ReactNode;
}) {
  const saved = useSaved();
  const on = isSaved(saved, item.kind, item.id);
  const row = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const [dx, setDx] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [pop, setPop] = useState(false);

  function commitSave() {
    const removing = on;
    toggleSaved(item);
    hapticTick();
    markSwipeUsed();
    if (!removing) {
      setPop(true);
      window.setTimeout(() => setPop(false), 320);
    }
    showToast(removing ? "Off your plans" : "You're in! It's on your plans.", () => toggleSaved(item));
  }

  function commitShare() {
    markSwipeUsed();
    hapticTick();
    void shareOrCopy(share);
  }

  function onPointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (event.clientX <= 20) return;
    const target = event.target as HTMLElement | null;
    if (target?.closest("a, .save-btn, .share-btn, summary, input, textarea, select")) return;
    drag.current = { x: event.clientX, y: event.clientY, t: performance.now(), pointerId: event.pointerId, axis: null };
  }

  function onPointerMove(event: React.PointerEvent<HTMLDivElement>) {
    const start = drag.current;
    if (!start || start.pointerId !== event.pointerId) return;
    const deltaX = event.clientX - start.x;
    const deltaY = event.clientY - start.y;
    if (!start.axis) {
      if (Math.hypot(deltaX, deltaY) < 10) return;
      start.axis = Math.abs(deltaX) > Math.abs(deltaY) ? "x" : "y";
      if (start.axis === "y") {
        drag.current = null;
        return;
      }
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        /* synthetic pointers */
      }
      setDragging(true);
    }
    if (start.axis !== "x") return;
    const width = row.current?.offsetWidth ?? 1;
    setDx(Math.max(-width, Math.min(width, deltaX)));
  }

  function finish(event: React.PointerEvent<HTMLDivElement>) {
    const start = drag.current;
    drag.current = null;
    setDragging(false);
    if (!start || start.axis !== "x") {
      setDx(0);
      return;
    }
    const deltaX = event.clientX - start.x;
    const dt = Math.max(1, performance.now() - start.t);
    const velocity = deltaX / dt;
    const width = row.current?.offsetWidth || 1;
    const fling = Math.abs(velocity) > 0.6 && Math.abs(deltaX) > 48;
    const passed = Math.abs(deltaX) > width * 0.35;
    if ((fling || passed) && deltaX > 0) commitSave();
    else if ((fling || passed) && deltaX < 0) commitShare();
    else if (Math.abs(deltaX) > 8) {
      const stopClick = (click: Event) => {
        click.preventDefault();
        click.stopPropagation();
      };
      row.current?.addEventListener("click", stopClick, { capture: true, once: true });
    }
    setDx(0);
  }

  const side = dx > 0 ? "save" : dx < 0 ? "share" : null;

  return (
    <div
      ref={row}
      className={side ? "swipe-row is-swiping" : "swipe-row"}
      data-swipe="1"
      data-item-id={item.id}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={finish}
      onPointerCancel={() => {
        drag.current = null;
        setDragging(false);
        setDx(0);
      }}
    >
      {side === "save" ? (
        <div className="swipe-action is-save" aria-hidden>
          <Hand className={pop ? "swipe-heart is-pop" : "swipe-heart"} size={26} strokeWidth={2.2} />
        </div>
      ) : null}
      {side === "share" ? (
        <div className="swipe-action is-share" aria-hidden>
          <Share size={24} strokeWidth={2.2} />
        </div>
      ) : null}
      <div
        className={dragging ? "swipe-face is-dragging" : "swipe-face"}
        style={dx !== 0 ? { transform: `translateX(${dx}px)` } : undefined}
      >
        {children}
      </div>
    </div>
  );
}
