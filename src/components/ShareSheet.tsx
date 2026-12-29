"use client";

import { useEffect, useState } from "react";
import { Copy, Share, X } from "lucide-react";
import { BrandMark } from "@/components/brand/Logo";
import { absoluteItemUrl } from "@/lib/item-link";
import { SHARE_EVENT, type SharePayload } from "@/lib/share-sheet";
import { SITE_TAGLINE, SITE_TITLE } from "@/lib/site";
import { showToast } from "@/lib/toast";

export function ShareSheet() {
  const [payload, setPayload] = useState<SharePayload | null>(null);

  useEffect(() => {
    const onShare = (event: Event) => {
      const detail = (event as CustomEvent<SharePayload>).detail;
      if (detail?.url) setPayload(detail);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPayload(null);
    };
    window.addEventListener(SHARE_EVENT, onShare);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener(SHARE_EVENT, onShare);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  if (!payload) return null;

  const url = absoluteItemUrl(payload.url);
  const host = (() => {
    try {
      return new URL(url).host.replace(/^www\./, "");
    } catch {
      return "nearby";
    }
  })();
  const blurb = payload.text?.trim() || SITE_TAGLINE;

  const close = () => setPayload(null);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      showToast("Link copied. Go drop it in the group chat.");
      close();
    } catch {
      showToast("Copy this link from the address bar");
    }
  };

  const share = async () => {
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: payload.title, text: payload.text || payload.title, url });
        close();
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    await copy();
  };

  return (
    <div className="share-layer">
      <button type="button" className="scrim" aria-label="Close share" onClick={close} />
      <div className="share-sheet" role="dialog" aria-modal="true" aria-labelledby="share-title">
        <div className="share-sheet-head">
          <h2 id="share-title" className="shout">
            Send this
          </h2>
          <button type="button" className="icon-btn" aria-label="Close" onClick={close}>
            <X size={18} strokeWidth={2.2} aria-hidden />
          </button>
        </div>
        <article className="share-card" aria-label="Share preview">
          <div className="share-card-copy">
            <p className="share-card-brand">
              <BrandMark />
              nearby
            </p>
            <strong>{payload.title || SITE_TITLE}</strong>
            <p>{blurb}</p>
            <small>{host}</small>
          </div>
          <span className="share-card-tile" aria-hidden>
            <BrandMark className="share-card-mark" />
          </span>
        </article>
        <div className="share-sheet-actions">
          <button type="button" className="btn-primary" onClick={() => void share()}>
            <Share size={18} strokeWidth={2.2} aria-hidden />
            Share
          </button>
          <button type="button" className="btn-secondary" onClick={() => void copy()}>
            <Copy size={18} strokeWidth={2.2} aria-hidden />
            Copy link
          </button>
        </div>
      </div>
    </div>
  );
}
