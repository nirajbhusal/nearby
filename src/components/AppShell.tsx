"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { CalendarHeart, House, KeyRound, MessageCircle, Music, PanelLeft, Search, Ticket, Trophy, User, Utensils } from "lucide-react";
import { BrandLockup, BrandMark } from "@/components/brand/Logo";
import { InstallBridge } from "@/components/InstallPrompt";
import { AvatarFace } from "@/components/ProfileAvatar";
import { RegisterSW } from "@/components/RegisterSW";
import { SearchDialog, openSearch } from "@/components/SearchDialog";
import { ShareSheet } from "@/components/ShareSheet";
import { toHref } from "@/components/SiteLink";
import { IntroSplash } from "@/components/motion/IntroSplash";
import { ToastHost } from "@/components/motion/ToastHost";
import { SettingsMenu, ThemeSync, ThemeToggle } from "@/components/ThemeToggle";
import { community } from "@/lib/community/backend";
import { profileInitial } from "@/lib/local-profile";
import { useProfile } from "@/lib/profile-store";
import { normalizeRoute, pageTitle, routeBucket, tabActive } from "@/lib/route-chrome";
import { playSound, unlockSounds } from "@/lib/sound";
import { sidebarRailNow, subscribeSidebar, writeSidebarRail } from "@/lib/sidebar";
import { BUCKETS } from "@/lib/spots/buckets";
import type { Bucket } from "@/lib/spots/types";

const BUCKET_ICON: Record<Bucket, typeof House> = { eat: Utensils, hangout: Music, live: KeyRound, play: Ticket };

function scrollHomeIfHere(event: { preventDefault: () => void }) {
  const path = normalizeRoute(window.location.pathname);
  if (path !== "/" || window.location.hash) return;
  event.preventDefault();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

const MAIN = [{ href: "/", label: "Home", icon: House, bucket: undefined }, ...BUCKETS.map((bucket) => ({ href: bucket.href, label: bucket.label, icon: BUCKET_ICON[bucket.id], bucket: bucket.id }))];

const SOCIAL = [
  { href: "/feed", label: "The buzz", icon: MessageCircle },
  { href: "/best", label: "Top picks", icon: Trophy },
];

function subscribeLocation(onStoreChange: () => void) {
  window.addEventListener("popstate", onStoreChange);
  window.addEventListener("pageshow", onStoreChange);
  window.addEventListener("hashchange", onStoreChange);
  return () => {
    window.removeEventListener("popstate", onStoreChange);
    window.removeEventListener("pageshow", onStoreChange);
    window.removeEventListener("hashchange", onStoreChange);
  };
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const routerPath = usePathname() || "/";
  const path = useSyncExternalStore(
    subscribeLocation,
    () => normalizeRoute(window.location.pathname),
    () => normalizeRoute(routerPath),
  );
  const bucket = routeBucket(path);
  const initial = profileInitial(useProfile().name);
  const rail = useSyncExternalStore(subscribeSidebar, sidebarRailNow, () => false);
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    const unlock = () => unlockSounds();
    window.addEventListener("pointerdown", unlock, { once: true });
    window.addEventListener("keydown", unlock, { once: true });
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, []);

  useEffect(() => {
    if ("scrollRestoration" in history) history.scrollRestoration = "manual";
    const toTop = (event?: PageTransitionEvent) => {
      if (event?.persisted) return;
      const hash = window.location.hash.slice(1);
      if (hash) {
        document.getElementById(hash)?.scrollIntoView();
        return;
      }
      window.scrollTo(0, 0);
    };
    toTop();
    window.addEventListener("pageshow", toTop);
    const sync = () => setOffline(navigator.onLine === false);
    sync();
    window.addEventListener("offline", sync);
    window.addEventListener("online", sync);
    return () => {
      window.removeEventListener("pageshow", toTop);
      window.removeEventListener("offline", sync);
      window.removeEventListener("online", sync);
    };
  }, []);

  useEffect(() => {
    if (window.location.hash) return;
    window.scrollTo(0, 0);
  }, [path]);

  // Shared posts and accounts load once the page is up. Nothing runs while they are kept on the device.
  useEffect(() => {
    const timer = window.setTimeout(() => community.start?.(), 0);
    return () => window.clearTimeout(timer);
  }, []);

  const face = initial ? <AvatarFace className="tab-avatar" /> : <User size={20} strokeWidth={2.2} aria-hidden />;

  return (
    <>
      <a href="#content" className="skip-link">
        Skip to content
      </a>
      <div className="app-shell">
        <aside id="site-sidebar" className="side-nav" aria-label="Sections">
          <div className="side-brand">
            <a className="brand-lockup" href={toHref("/")} aria-label="Nearby home" onClick={scrollHomeIfHere}>
              <BrandLockup />
            </a>
            <button
              type="button"
              className="icon-btn side-collapse"
              aria-expanded={!rail}
              aria-controls="site-sidebar"
              aria-label={rail ? "Expand sidebar" : "Collapse sidebar"}
              onClick={() => writeSidebarRail(!rail)}
            >
              <PanelLeft size={18} strokeWidth={2.2} aria-hidden />
            </button>
          </div>
          <button type="button" className="side-search" data-label="Search" aria-keyshortcuts="Control+K Meta+K" onClick={openSearch}>
            <Search size={20} strokeWidth={2.4} aria-hidden />
            <span>What are you up for?</span>
          </button>
          <nav className="side-links" aria-label="Main">
            {MAIN.map((item) => (
              <a
                key={item.href}
                href={toHref(item.href)}
                data-label={item.label}
                data-bucket={item.bucket}
                aria-current={tabActive(path, item.href) ? "page" : undefined}
                onClick={(event) => {
                  playSound("tab");
                  if (item.href === "/") scrollHomeIfHere(event);
                }}
              >
                <item.icon size={20} strokeWidth={2.2} aria-hidden />
                <span>{item.label}</span>
              </a>
            ))}
            <hr />
            {SOCIAL.map((item) => (
              <a
                key={item.href}
                href={toHref(item.href)}
                data-label={item.label}
                aria-current={tabActive(path, item.href) ? "page" : undefined}
                onClick={() => playSound("tab")}
              >
                <item.icon size={20} strokeWidth={2.2} aria-hidden />
                <span>{item.label}</span>
              </a>
            ))}
            <a href={toHref("/profile#saved")} data-label="Your plans">
              <CalendarHeart size={20} strokeWidth={2.2} aria-hidden />
              <span>Your plans</span>
            </a>
          </nav>
          <div className="side-foot">
            <div className="side-profile-row">
              <a href={toHref("/profile")} data-label="You" aria-current={tabActive(path, "/profile") ? "page" : undefined}>
                {face}
                <span>You</span>
              </a>
              <ThemeToggle />
            </div>
            <SettingsMenu />
          </div>
        </aside>
        <div className="shell-main">
          <header className="mobile-top" data-bucket={bucket ?? undefined}>
            <a className="brand-lockup" href={toHref("/")} aria-label="Nearby home" onClick={scrollHomeIfHere}>
              {path === "/" ? <BrandLockup /> : <BrandMark />}
            </a>
            <p className="mobile-title">{path === "/" ? "" : pageTitle(path)}</p>
            <div className="mobile-actions">
              <button type="button" className="icon-btn" aria-label="Search" onClick={openSearch}>
                <Search size={20} strokeWidth={2.4} aria-hidden />
              </button>
              <a className="icon-btn" href={toHref("/feed")} aria-label="The buzz" aria-current={tabActive(path, "/feed") ? "page" : undefined}>
                <MessageCircle size={20} strokeWidth={2.2} aria-hidden />
              </a>
              <a className="icon-btn" href={toHref("/profile")} aria-label="You and your plans" aria-current={tabActive(path, "/profile") ? "page" : undefined}>
                {face}
              </a>
            </div>
          </header>
          {offline ? (
            <p className="offline-note" role="status">
              You&rsquo;re offline. Pages you&rsquo;ve opened lately still work.
            </p>
          ) : null}
          <div id="content" className={bucket ? "stage-frame" : "page-frame"}>
            {children}
          </div>
        </div>
      </div>
      <nav className="tab-bar" aria-label="Main tabs">
        {MAIN.map((item) => (
          <a
            key={item.href}
            href={toHref(item.href)}
            data-bucket={item.bucket}
            aria-current={tabActive(path, item.href) ? "page" : undefined}
            onClick={(event) => {
              playSound("tab");
              if (item.href === "/") scrollHomeIfHere(event);
            }}
          >
            <span className="tab-icon">
              <item.icon size={22} strokeWidth={2.2} aria-hidden />
            </span>
            <span className="tab-label">{item.label}</span>
          </a>
        ))}
      </nav>
      <SearchDialog />
      <ShareSheet />
      <IntroSplash />
      <ToastHost />
      <ThemeSync />
      <InstallBridge />
      <RegisterSW />
    </>
  );
}
