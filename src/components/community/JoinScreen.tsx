"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { Check, LocateFixed } from "lucide-react";
import { HomeIllustration } from "@/components/home/HomeIllustrations";
import { toHref } from "@/components/SiteLink";
import { MemberAvatar } from "@/components/community/parts";
import { community } from "@/lib/community/backend";
import { GROUP_CITY_LABEL, NEARBY_GROUPS, groupById, nearestGroup, type GroupCity } from "@/lib/community/groups";
import {
  HANDLE_MAX,
  NAME_MAX,
  PASSWORD_MAX,
  PASSWORD_MIN,
  currentMember,
  handleProblem,
  normalizeHandle,
} from "@/lib/community/logic";
import { useCommunity, useOnDevice } from "@/lib/community/store";
import type { Member } from "@/lib/community/types";
import { AVATAR_COLORS } from "@/lib/local-profile";
import { useProfile } from "@/lib/profile-store";
import { showToast } from "@/lib/toast";

const CITIES: GroupCity[] = ["kathmandu", "pokhara"];

const HOUSE_RULES = [
  "Post what you saw, ate or know yourself.",
  "Be kind. No hate, no harassment, no private details about other people.",
  "No spam or paid reviews. Owners say so when they review their own place.",
];

/** Only same-site paths are allowed as the place to go after signing up. */
function safeNext(value: string | null): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return "/feed";
  return value;
}

/** True when accounts are shared between phones and need an email and password. */
const SHARED = community.kind === "hosted";

/** Register, log in and log out. On the device backend an account lives on this phone. */
export function JoinScreen() {
  const state = useCommunity();
  const onDevice = useOnDevice();
  const member = currentMember(state);
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const [mode, setMode] = useState<"signup" | "login">("signup");
  const [confirmEmail, setConfirmEmail] = useState(false);

  return (
    <main className="page-wrap cm-page">
      <header className="page-hero section-hero">
        <div className="section-banner">
          <div className="section-hero-copy">
            <h1 className="font-display page-title">{member ? "You are in" : "Join Nearby"}</h1>
            <p className="lede">
              {member ? "Post, like and review as yourself." : "Sign up to post, like and review places near you."}
            </p>
          </div>
          <HomeIllustration kind="join" className="page-art" />
        </div>
      </header>

      {!onDevice ? null : member ? (
        <SignedIn member={member} next={next} posts={state.posts.filter((post) => post.authorId === member.id).length} reviews={state.reviews.filter((review) => review.authorId === member.id).length} />
      ) : (
        <>
          <div className="segment cm-city" role="group" aria-label="Sign up or log in">
            <button type="button" aria-pressed={mode === "signup"} onClick={() => setMode("signup")}>
              Sign up
            </button>
            <button type="button" aria-pressed={mode === "login"} onClick={() => setMode("login")}>
              Log in
            </button>
          </div>
          {confirmEmail ? (
            <p className="cm-note" role="status">
              <strong>Check your email.</strong> Open the link we sent to confirm your account, then log in here.
            </p>
          ) : null}
          {mode === "signup" ? (
            <SignUpForm
              taken={SHARED ? [] : state.members.map((row) => row.handle)}
              onConfirmEmail={() => {
                setConfirmEmail(true);
                setMode("login");
              }}
            />
          ) : SHARED ? (
            <EmailLogIn />
          ) : (
            <LogIn members={state.members} />
          )}
        </>
      )}

      {community.kind === "device" ? (
        <section className="settings-group" aria-labelledby="join-how">
          <h2 id="join-how">How accounts work today</h2>
          <p className="group-note">
            This is the early version. Your account, posts and reviews are kept on this phone only, so there is no password
            and nothing to leak. Log-in with a phone number or email, and seeing other people&rsquo;s posts, arrive when
            Nearby accounts are switched on.
          </p>
        </section>
      ) : (
        <section className="settings-group" aria-labelledby="join-how">
          <h2 id="join-how">How accounts work</h2>
          <p className="group-note">
            Your account works on any phone. Your name, username, posts and reviews are public. Your email is only used to
            log in and is not shown to anyone.
          </p>
        </section>
      )}
    </main>
  );
}

function SignedIn({ member, next, posts, reviews }: { member: Member; next: string; posts: number; reviews: number }) {
  const group = groupById(member.groupId);
  return (
    <section className="cm-form" aria-label="Your account">
      <div className="cm-byline">
        <MemberAvatar name={member.name} color={member.color} large />
        <div className="cm-byline-copy">
          <strong>{member.name}</strong>
          <small>
            @{member.handle}
            {group ? ` · ${group.name}` : ""}
          </small>
        </div>
      </div>
      <p className="cm-stats">
        <span>
          <strong className="tabular">{posts}</strong> {posts === 1 ? "post" : "posts"}
        </span>
        <span>
          <strong className="tabular">{reviews}</strong> {reviews === 1 ? "review" : "reviews"}
        </span>
      </p>
      <div className="cm-form-foot">
        <button
          type="button"
          className="btn-secondary"
          onClick={async () => {
            const result = await community.signOut();
            showToast(result.ok ? (SHARED ? "Logged out." : "Logged out. Your posts stay on this phone.") : result.error);
          }}
        >
          Log out
        </button>
        <a className="btn-primary" href={toHref(next)}>
          Continue
        </a>
      </div>
    </section>
  );
}

function SignUpForm({ taken, onConfirmEmail }: { taken: string[]; onConfirmEmail: () => void }) {
  const profile = useProfile();
  const [name, setName] = useState(profile.name);
  const [handle, setHandle] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [groupId, setGroupId] = useState("");
  const [color, setColor] = useState<string>(profile.color || AVATAR_COLORS[0]);
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [locating, setLocating] = useState(false);
  const handleHint = handle ? handleProblem(handle, taken) : null;

  function locate() {
    if (!("geolocation" in navigator)) {
      showToast("This browser cannot share a location. Pick your area from the list.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocating(false);
        const hit = nearestGroup(position.coords.latitude, position.coords.longitude);
        if (hit.km > 25) {
          showToast("You look far from the areas Nearby covers so far. Pick the one you know best.");
          return;
        }
        setGroupId(hit.group.id);
        showToast(`Closest area: ${hit.group.name}`);
      },
      () => {
        setLocating(false);
        showToast("Could not read your location. Pick your area from the list.");
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 600_000 },
    );
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!agreed) {
      setError("Tick the box to agree to the house rules.");
      return;
    }
    setBusy(true);
    const result = await community.signUp(SHARED ? { name, handle, groupId, color, email, password } : { name, handle, groupId, color });
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setError(null);
    if (!result.value) {
      setPassword("");
      onConfirmEmail();
      return;
    }
    showToast(`Welcome, ${result.value.name}`);
  }

  return (
    <form className="cm-form" onSubmit={submit}>
      <label className="cm-field">
        <span>Your name</span>
        <input
          className="cm-input"
          value={name}
          maxLength={NAME_MAX}
          onChange={(event) => setName(event.target.value)}
          autoComplete="name"
          placeholder="Shown on your posts"
        />
      </label>
      <label className="cm-field">
        <span>Username</span>
        <input
          className="cm-input"
          value={handle}
          maxLength={HANDLE_MAX + 1}
          onChange={(event) => setHandle(normalizeHandle(event.target.value))}
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="letters, numbers, underscore"
        />
        {handleHint ? <small className="cm-error">{handleHint}</small> : null}
      </label>
      {SHARED ? (
        <>
          <label className="cm-field">
            <span>Email</span>
            <input
              className="cm-input"
              type="email"
              inputMode="email"
              value={email}
              maxLength={254}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="Used to log in, never shown"
            />
          </label>
          <label className="cm-field">
            <span>Password</span>
            <input
              className="cm-input"
              type="password"
              value={password}
              maxLength={PASSWORD_MAX}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="new-password"
              placeholder={`At least ${PASSWORD_MIN} characters`}
            />
          </label>
        </>
      ) : null}
      <div className="cm-field">
        <span id="join-area">Your home area</span>
        <div className="cm-row">
          <select className="cm-input" aria-labelledby="join-area" value={groupId} onChange={(event) => setGroupId(event.target.value)}>
            <option value="">Choose an area</option>
            {CITIES.map((id) => (
              <optgroup key={id} label={GROUP_CITY_LABEL[id]}>
                {NEARBY_GROUPS.filter((item) => item.city === id).map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
          <button type="button" className="btn-secondary cm-locate" onClick={locate} disabled={locating}>
            <LocateFixed size={16} strokeWidth={1.6} aria-hidden />
            {locating ? "Finding" : "Near me"}
          </button>
        </div>
      </div>
      <div className="cm-field">
        <span id="join-color">Avatar colour</span>
        <div className="cm-swatches" role="radiogroup" aria-labelledby="join-color">
          {AVATAR_COLORS.map((value) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={color === value}
              aria-label={`Colour ${value}`}
              className="cm-swatch"
              style={{ background: value }}
              onClick={() => setColor(value)}
            >
              {color === value ? <Check size={16} strokeWidth={2.4} aria-hidden /> : null}
            </button>
          ))}
        </div>
      </div>
      <div className="cm-rules">
        <p className="cm-form-title">House rules</p>
        <ul>
          {HOUSE_RULES.map((rule) => (
            <li key={rule}>{rule}</li>
          ))}
        </ul>
        <label className="cm-check">
          <input type="checkbox" checked={agreed} onChange={(event) => setAgreed(event.target.checked)} />
          <span>I will follow the house rules.</span>
        </label>
      </div>
      {error ? (
        <p className="cm-error" role="alert">
          {error}
        </p>
      ) : null}
      <div className="cm-form-foot">
        <button type="submit" className="btn-primary" disabled={busy}>
          Create account
        </button>
      </div>
    </form>
  );
}

function EmailLogIn() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    const result = await community.signIn({ email, password });
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setError(null);
    setPassword("");
    showToast("Welcome back");
  }

  return (
    <form className="cm-form" onSubmit={submit} aria-label="Log in">
      <label className="cm-field">
        <span>Email</span>
        <input
          className="cm-input"
          type="email"
          inputMode="email"
          value={email}
          maxLength={254}
          onChange={(event) => setEmail(event.target.value)}
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
        />
      </label>
      <label className="cm-field">
        <span>Password</span>
        <input
          className="cm-input"
          type="password"
          value={password}
          maxLength={PASSWORD_MAX}
          onChange={(event) => setPassword(event.target.value)}
          autoComplete="current-password"
        />
      </label>
      {error ? (
        <p className="cm-error" role="alert">
          {error}
        </p>
      ) : null}
      <div className="cm-form-foot">
        <button type="submit" className="btn-primary" disabled={busy}>
          Log in
        </button>
      </div>
    </form>
  );
}

function LogIn({ members }: { members: Member[] }) {
  if (members.length === 0) {
    return (
      <section className="cm-form" aria-label="Log in">
        <p className="cm-form-title">No account on this phone yet</p>
        <p className="group-note">Sign up first. Logging in from another phone arrives when Nearby accounts are switched on.</p>
      </section>
    );
  }
  return (
    <section className="cm-form" aria-label="Log in">
      <p className="cm-form-title">Accounts on this phone</p>
      <div className="settings-list">
        {members.map((member) => (
          <button
            key={member.id}
            type="button"
            className="settings-row"
            onClick={async () => {
              const result = await community.signIn({ memberId: member.id });
              showToast(result.ok ? `Welcome back, ${member.name}` : result.error);
            }}
          >
            <MemberAvatar name={member.name} color={member.color} />
            <span className="settings-copy">
              <strong>{member.name}</strong>
              <small>@{member.handle}</small>
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}
