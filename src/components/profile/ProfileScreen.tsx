"use client";

import { useState, useSyncExternalStore } from "react";
import { ChevronRight, Download, Info, Moon, Ruler, Share, Store, Trash2, User, Volume2 } from "lucide-react";
import { SiteLink as Link } from "@/components/SiteLink";
import { CommunityCard } from "@/components/community/CommunityCard";
import { useInstallOffer } from "@/components/InstallPrompt";
import { PeekEmpty } from "@/components/peek/Peek";
import { SpotFlyer } from "@/components/spots/Flyer";
import { ThemeChoiceControl } from "@/components/ThemeToggle";
import { BUSINESS_ON } from "@/lib/business/backend";
import { useAddedSpots } from "@/lib/business/store";
import { community } from "@/lib/community/backend";
import { AVATAR_COLORS, homeCityId, profileInitial } from "@/lib/local-profile";
import { clearLocalData, toggleSaved, useProfile, useSaved, useUnits, writeProfile, writeUnits } from "@/lib/profile-store";
import { DestinationPicker } from "@/components/spots/DestinationPicker";
import { readSoundOn, subscribeSound, writeSoundOn } from "@/lib/sound";
import { BUCKETS, cityInfo } from "@/lib/spots/buckets";
import { spotById } from "@/lib/spots/data";

export function ProfileScreen() {
  const profile = useProfile();
  const initial = profileInitial(profile.name);

  return (
    <main className="page-wrap profile-page">
      <header className="profile-card">
        <span className="avatar-face avatar-lg" style={{ background: profile.color }} aria-hidden>
          {initial || <User size={34} strokeWidth={2.4} />}
        </span>
        <div className="profile-card-copy">
          <h1 className="shout page-title">{profile.name.trim() || "Hey, you"}</h1>
          <p className="lede">Your plans, your crew, your settings.</p>
        </div>
      </header>

      <Plans />
      <CommunityCard />

      <section className="settings-group" aria-labelledby="profile-you">
        <h2 id="profile-you">About you</h2>
        <div className="settings-list">
          <label className="settings-row settings-stack">
            <strong>What do we call you?</strong>
            <input
              className="cm-input"
              value={profile.name}
              placeholder="Your name, or something cooler"
              autoComplete="name"
              maxLength={80}
              onChange={(event) => writeProfile({ ...profile, name: event.target.value })}
            />
          </label>
          <div className="settings-row settings-stack">
            <strong id="profile-colour">Your colour</strong>
            <div className="cm-swatches" role="radiogroup" aria-labelledby="profile-colour">
              {AVATAR_COLORS.map((color, index) => (
                <button
                  key={color}
                  type="button"
                  role="radio"
                  aria-checked={profile.color === color}
                  aria-label={`Colour ${index + 1}`}
                  className="cm-swatch"
                  style={{ background: color }}
                  onClick={() => writeProfile({ ...profile, color })}
                />
              ))}
            </div>
          </div>
          <div className="settings-row settings-stack">
            <strong>Your city</strong>
            <DestinationPicker
              layout="wrap"
              label="Your city"
              value={homeCityId(profile)}
              onChange={(city) => city !== "all" && writeProfile({ ...profile, homeCity: cityInfo(city).label })}
            />
          </div>
        </div>
      </section>

      <SettingsGroup />

      <p className="fine">
        {community.kind === "hosted"
          ? "Your plans and settings stay on this device. Posts and reviews go with your Nearby account."
          : "Everything here stays on this device. Syncing between phones comes with Nearby accounts."}
      </p>
    </main>
  );
}

function Plans() {
  const saved = useSaved();
  const added = useAddedSpots();
  return (
    <section id="saved" className="settings-group" aria-labelledby="profile-plans">
      <h2 id="profile-plans">Your plans</h2>
      {saved.length === 0 ? (
        <div className="settings-list settings-empty">
          <PeekEmpty>
            <p>
              <strong>No plans yet?</strong> Tap &ldquo;I&rsquo;m in&rdquo; on any place and it lands here.
            </p>
            <Link className="btn-primary" href="/">
              Find something to do
            </Link>
          </PeekEmpty>
        </div>
      ) : null}
      {saved.some((item) => item.kind === "event") ? (
        <div className="plan-group">
          <h3>
            Events <span className="chip-count">{saved.filter((item) => item.kind === "event").length}</span>
          </h3>
          <div className="settings-list">
            {saved
              .filter((item) => item.kind === "event")
              .map((item) => (
                <div key={item.id} className="settings-row plan-row">
                  <Link href={item.href} className="spot-open">
                    <span className="flyer is-thumb" data-bucket="play" />
                    <span className="settings-copy">
                      <strong>{item.title}</strong>
                      {item.subtitle ? <small>{item.subtitle}</small> : null}
                    </span>
                    <ChevronRight size={18} strokeWidth={2.2} aria-hidden />
                  </Link>
                  <button type="button" className="plan-out" data-sound="own" aria-label={`I'm out of ${item.title}`} onClick={() => toggleSaved(item)}>
                    I&rsquo;m out
                  </button>
                </div>
              ))}
          </div>
        </div>
      ) : null}
      {BUCKETS.map((bucket) => {
        const rows = saved.filter((item) => item.kind === bucket.id);
        if (rows.length === 0) return null;
        return (
          <div key={bucket.id} className="plan-group">
            <h3>
              {bucket.label} <span className="chip-count">{rows.length}</span>
            </h3>
            <div className="settings-list">
              {rows.map((item) => {
                const spot = spotById(item.id) ?? added.find((row) => row.id === item.id) ?? null;
                return (
                  <div key={item.id} className="settings-row plan-row">
                    <Link href={item.href} className="spot-open">
                      {spot ? <SpotFlyer spot={spot} className="is-thumb" /> : <span className="flyer is-thumb" data-bucket={item.kind} />}
                      <span className="settings-copy">
                        <strong>{item.title}</strong>
                        {item.subtitle ? <small>{item.subtitle}</small> : null}
                      </span>
                      <ChevronRight size={18} strokeWidth={2.2} aria-hidden />
                    </Link>
                    <button type="button" className="plan-out" data-sound="own" aria-label={`I'm out of ${item.title}`} onClick={() => toggleSaved(item)}>
                      I&rsquo;m out
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </section>
  );
}

function SettingsGroup() {
  const units = useUnits();
  const install = useInstallOffer();
  const soundOn = useSyncExternalStore(subscribeSound, readSoundOn, () => true);
  const [clearArmed, setClearArmed] = useState(false);

  return (
    <section className="settings-group" id="settings" aria-labelledby="profile-settings">
      <h2 id="profile-settings">Settings</h2>
      <div className="settings-list">
        <div className="settings-row settings-stack">
          <span className="settings-label">
            <span className="settings-icon" aria-hidden>
              <Moon size={18} strokeWidth={2.2} />
            </span>
            <strong>Lights</strong>
          </span>
          <ThemeChoiceControl />
        </div>
        <div className="settings-row settings-stack">
          <span className="settings-label">
            <span className="settings-icon" aria-hidden>
              <Volume2 size={18} strokeWidth={2.2} />
            </span>
            <strong>Sound</strong>
          </span>
          <div className="seg seg-fill" role="group" aria-label="Sound">
            <button type="button" data-sound="own" aria-pressed={soundOn} onClick={() => writeSoundOn(true)}>
              On
            </button>
            <button type="button" data-sound="own" aria-pressed={!soundOn} onClick={() => writeSoundOn(false)}>
              Off
            </button>
          </div>
        </div>
        <div className="settings-row settings-stack">
          <span className="settings-label">
            <span className="settings-icon" aria-hidden>
              <Ruler size={18} strokeWidth={2.2} />
            </span>
            <strong>Distance</strong>
          </span>
          <div className="seg seg-fill" role="group" aria-label="Distance units">
            <button type="button" aria-pressed={units === "km"} onClick={() => writeUnits("km")}>
              Kilometres
            </button>
            <button type="button" aria-pressed={units === "mi"} onClick={() => writeUnits("mi")}>
              Miles
            </button>
          </div>
        </div>
        {install.mode === "prompt" ? (
          <button type="button" className="settings-row" onClick={() => void install.install()}>
            <span className="settings-icon" aria-hidden>
              <Download size={18} strokeWidth={2.2} />
            </span>
            <span className="settings-copy">
              <strong>Put Nearby on your home screen</strong>
              <small>One tap to your next plan</small>
            </span>
            <ChevronRight size={18} strokeWidth={2.2} aria-hidden />
          </button>
        ) : install.mode === "ios" ? (
          <p className="settings-row">
            <span className="settings-icon" aria-hidden>
              <Share size={18} strokeWidth={2.2} />
            </span>
            <span className="settings-copy">
              <strong>Put Nearby on your home screen</strong>
              <small>Tap Share, then Add to Home Screen</small>
            </span>
          </p>
        ) : null}
        {BUSINESS_ON ? (
          <Link className="settings-row" href="/business">
            <span className="settings-icon" aria-hidden>
              <Store size={18} strokeWidth={2.2} />
            </span>
            <span className="settings-copy">
              <strong>Run a place?</strong>
              <small>Add it, claim it, get verified</small>
            </span>
            <ChevronRight size={18} strokeWidth={2.2} aria-hidden />
          </Link>
        ) : null}
        <Link className="settings-row" href="/about">
          <span className="settings-icon" aria-hidden>
            <Info size={18} strokeWidth={2.2} />
          </span>
          <span className="settings-copy">
            <strong>About Nearby</strong>
            <small>Where the places come from</small>
          </span>
          <ChevronRight size={18} strokeWidth={2.2} aria-hidden />
        </Link>
        <Link className="settings-row" href="/privacy">
          <span className="settings-icon" aria-hidden>
            <Info size={18} strokeWidth={2.2} />
          </span>
          <span className="settings-copy">
            <strong>Privacy</strong>
            <small>What stays on this device</small>
          </span>
          <ChevronRight size={18} strokeWidth={2.2} aria-hidden />
        </Link>
        <button type="button" className="settings-row settings-danger" onClick={() => (clearArmed ? clearLocalData() : setClearArmed(true))}>
          <span className="settings-icon is-danger" aria-hidden>
            <Trash2 size={18} strokeWidth={2.2} />
          </span>
          <span className="settings-copy">
            <strong>{clearArmed ? "Yes, clear everything" : "Clear this device"}</strong>
            <small>
              {clearArmed
                ? "This deletes your plans, profile, settings, and any posts and reviews kept on this device"
                : "Plans, profile, settings, and posts kept on this device"}
            </small>
          </span>
        </button>
      </div>
    </section>
  );
}
