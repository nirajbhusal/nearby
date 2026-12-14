"use client";

import { useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Heart, MapPin, Trash2, X } from "lucide-react";
import { HomeIllustration } from "@/components/home/HomeIllustrations";
import { EmptyState } from "@/components/nepal/EmptyState";
import { toHref } from "@/components/SiteLink";
import { DeviceNote, JoinPrompt, MemberAvatar, ReportMenu, useNow } from "@/components/community/parts";
import { community } from "@/lib/community/backend";
import { placeById, searchPlaces } from "@/lib/community/best";
import { GROUP_CITY_LABEL, NEARBY_GROUPS, groupById, groupsInCity, type GroupCity } from "@/lib/community/groups";
import { POST_KINDS, POST_MAX, currentMember, feedPosts, hasLiked, likeCount, timeAgo } from "@/lib/community/logic";
import { useCommunity } from "@/lib/community/store";
import type { Member, Post, PostKind } from "@/lib/community/types";
import { eventHref, foodHref } from "@/lib/item-link";
import { eventTiming, nepalEvents } from "@/lib/nepal/events";
import { cityForPlace } from "@/lib/nepal/food";
import { formatWhen } from "@/lib/nepal/format";
import { showToast } from "@/lib/toast";

const KIND_LABEL = new Map(POST_KINDS.map((kind) => [kind.id, kind.label]));
const CITIES: GroupCity[] = ["kathmandu", "pokhara"];

function eventCity(city: string | null): GroupCity | null {
  if (!city) return null;
  if (/pokhara/i.test(city)) return "pokhara";
  if (/kathmandu|lalitpur|patan|bhaktapur|kirtipur/i.test(city)) return "kathmandu";
  return null;
}

/** "Nearby now": what people around you are posting, by neighbourhood group. */
export function FeedScreen() {
  const state = useCommunity();
  const member = currentMember(state);
  const now = useNow();
  const params = useSearchParams();
  const router = useRouter();

  const group = groupById(params.get("group"));
  const cityParam = params.get("city");
  const city: GroupCity =
    group?.city ?? (cityParam === "pokhara" ? "pokhara" : cityParam === "kathmandu" ? "kathmandu" : (groupById(member?.groupId)?.city ?? "kathmandu"));

  function go(next: { city: GroupCity; groupId: string | null }) {
    const sp = new URLSearchParams();
    if (next.groupId) sp.set("group", next.groupId);
    else if (next.city !== "kathmandu") sp.set("city", next.city);
    const query = sp.toString();
    router.replace(`/feed${query ? `?${query}` : ""}`, { scroll: false });
  }

  const posts = feedPosts(state, { groupId: group?.id ?? null, city });
  const where = group ? group.name : GROUP_CITY_LABEL[city];
  const nextPath = `/feed${group ? `?group=${group.id}` : ""}`;

  const soon = useMemo(() => {
    if (!now) return [];
    return nepalEvents
      .filter((event) => event.start_date && eventTiming(event, now) === "upcoming" && eventCity(event.city) === city)
      .sort((a, b) => (a.start_date ?? "").localeCompare(b.start_date ?? ""))
      .slice(0, 3);
  }, [now, city]);

  return (
    <main className="page-wrap cm-page">
      <header className="page-hero section-hero">
        <div className="section-banner">
          <div className="section-hero-copy">
            <h1 className="font-display page-title">Nearby now</h1>
            <p className="lede">What people around you are eating, seeing and asking today.</p>
          </div>
          <HomeIllustration kind="feed" className="page-art" />
        </div>
      </header>

      <div className="segment cm-city" role="group" aria-label="City">
        {CITIES.map((id) => (
          <button key={id} type="button" aria-pressed={city === id} onClick={() => go({ city: id, groupId: null })}>
            {GROUP_CITY_LABEL[id]}
          </button>
        ))}
      </div>

      <div className="chip-row cm-groups" role="group" aria-label="Nearby groups">
        <button type="button" aria-pressed={!group} className={!group ? "chip chip-on" : "chip"} onClick={() => go({ city, groupId: null })}>
          All areas
        </button>
        {groupsInCity(city).map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={group?.id === item.id}
            className={group?.id === item.id ? "chip chip-on" : "chip"}
            onClick={() => go({ city, groupId: item.id })}
          >
            {item.name}
          </button>
        ))}
      </div>
      {group ? <p className="fine cm-group-blurb">{group.blurb}</p> : null}

      {member ? (
        <Composer key={group?.id ?? city} member={member} defaultGroupId={group?.id ?? (groupById(member.groupId)?.city === city ? member.groupId : groupsInCity(city)[0].id)} />
      ) : (
        <JoinPrompt action="post" next={nextPath} />
      )}

      <section aria-label={`Posts in ${where}`}>
        {posts.length === 0 ? (
          <EmptyState
            title={`No posts in ${where} yet`}
            body="Be the first. Say what is on, what you just ate, or ask a question."
          />
        ) : (
          <ul className="cm-feed">
            {posts.map((post) => (
              <PostCard key={post.id} post={post} now={now} />
            ))}
          </ul>
        )}
      </section>

      {soon.length > 0 ? (
        <section className="settings-group" aria-labelledby="feed-soon">
          <h2 id="feed-soon">On soon in {GROUP_CITY_LABEL[city]}</h2>
          <div className="settings-list">
            {soon.map((event) => (
              <a key={event.id} className="settings-row" href={toHref(eventHref(event.id))}>
                <span className="settings-copy">
                  <strong>{event.title}</strong>
                  <small>{event.start_date ? formatWhen(event.start_date, event.end_date) : ""}</small>
                </span>
              </a>
            ))}
          </div>
          <p className="fine">From Nearby&rsquo;s own events list, not posted by a member.</p>
        </section>
      ) : null}

      <DeviceNote />
    </main>
  );
}

function Composer({ member, defaultGroupId }: { member: Member; defaultGroupId: string }) {
  const [text, setText] = useState("");
  const [kind, setKind] = useState<PostKind>("update");
  const [groupId, setGroupId] = useState(defaultGroupId);
  const [placeId, setPlaceId] = useState<string | null>(null);
  const [placeQuery, setPlaceQuery] = useState("");
  const [picking, setPicking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const hint = POST_KINDS.find((item) => item.id === kind)?.hint ?? "";
  const place = placeById(placeId);
  const matches = picking ? searchPlaces(placeQuery) : [];

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    const result = await community.createPost({ text, kind, groupId, placeId });
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setText("");
    setPlaceId(null);
    setPlaceQuery("");
    setPicking(false);
    setError(null);
    showToast("Posted");
  }

  return (
    <form className="cm-form cm-composer" onSubmit={submit}>
      <div className="cm-byline">
        <MemberAvatar name={member.name} color={member.color} />
        <div className="cm-byline-copy">
          <strong>{member.name}</strong>
          <small>@{member.handle}</small>
        </div>
      </div>
      <div className="chip-wrap" role="group" aria-label="Kind of post">
        {POST_KINDS.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={kind === item.id}
            className={kind === item.id ? "chip chip-on" : "chip"}
            onClick={() => setKind(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>
      <label className="cm-field">
        <span className="sr-only">Your post</span>
        <textarea
          className="cm-input cm-textarea"
          value={text}
          rows={3}
          maxLength={POST_MAX}
          placeholder={hint}
          onChange={(event) => setText(event.target.value)}
        />
      </label>
      <div className="cm-row">
        <label className="cm-field cm-field-inline">
          <span>Area</span>
          <select className="cm-input" value={groupId} onChange={(event) => setGroupId(event.target.value)}>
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
        </label>
        {place ? (
          <span className="cm-place-chip">
            <MapPin size={14} strokeWidth={1.6} aria-hidden />
            {place.name}
            <button type="button" aria-label={`Remove ${place.name}`} onClick={() => setPlaceId(null)}>
              <X size={14} strokeWidth={1.8} aria-hidden />
            </button>
          </span>
        ) : (
          <button type="button" className="cm-action" aria-expanded={picking} onClick={() => setPicking((value) => !value)}>
            <MapPin size={16} strokeWidth={1.6} aria-hidden />
            <span>Add a place</span>
          </button>
        )}
      </div>
      {picking && !place ? (
        <div className="cm-place-pick">
          <label className="cm-field">
            <span>Find a café or food place</span>
            <input
              className="cm-input"
              value={placeQuery}
              onChange={(event) => setPlaceQuery(event.target.value)}
              placeholder="Type a name, like Honacha"
              autoComplete="off"
            />
          </label>
          {matches.length > 0 ? (
            <div className="settings-list">
              {matches.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="settings-row"
                  onClick={() => {
                    setPlaceId(item.id);
                    setPicking(false);
                  }}
                >
                  <span className="settings-copy">
                    <strong>{item.name}</strong>
                    <small>{[item.area, item.town].filter(Boolean).join(" · ")}</small>
                  </span>
                </button>
              ))}
            </div>
          ) : placeQuery.trim().length >= 2 ? (
            <p className="fine">No place with that name in Nearby&rsquo;s list yet.</p>
          ) : null}
        </div>
      ) : null}
      {error ? (
        <p className="cm-error" role="alert">
          {error}
        </p>
      ) : null}
      <div className="cm-form-foot">
        <span className="cm-count tabular">
          {text.length}/{POST_MAX}
        </span>
        <button type="submit" className="btn-primary" disabled={busy || text.trim().length === 0}>
          Post
        </button>
      </div>
    </form>
  );
}

function PostCard({ post, now }: { post: Post; now: Date | null }) {
  const state = useCommunity();
  const member = currentMember(state);
  const target = { type: "post" as const, id: post.id };
  const liked = hasLiked(state, target);
  const likes = likeCount(state, target);
  const own = member?.id === post.authorId;
  const group = groupById(post.groupId);
  const place = placeById(post.placeId);

  return (
    <li className="cm-post">
      <div className="cm-byline">
        <MemberAvatar name={post.authorName} color={post.authorColor} />
        <div className="cm-byline-copy">
          <strong>{post.authorName}</strong>
          <small>
            @{post.authorHandle}
            {group ? ` · ${group.name}` : ""}
            {now ? ` · ${timeAgo(post.createdAt, now)}` : ""}
          </small>
        </div>
        <span className="plug-pill">{KIND_LABEL.get(post.kind)}</span>
      </div>
      <p className="cm-text">{post.text}</p>
      {place ? (
        <a className="cm-place-chip" href={toHref(foodHref(place.id, cityForPlace(place)))}>
          <MapPin size={14} strokeWidth={1.6} aria-hidden />
          {place.name}
        </a>
      ) : null}
      <div className="cm-actions">
        <button
          type="button"
          className={liked ? "cm-action is-on" : "cm-action"}
          aria-pressed={liked}
          aria-label={liked ? "Unlike" : "Like"}
          onClick={async () => {
            const result = await community.toggleLike(target);
            if (!result.ok) showToast(result.error);
          }}
        >
          <Heart size={16} strokeWidth={1.6} aria-hidden />
          <span className="tabular">{likes > 0 ? likes : "Like"}</span>
        </button>
        {own ? (
          <button
            type="button"
            className="cm-action"
            onClick={async () => {
              const result = await community.deletePost(post.id);
              showToast(result.ok ? "Post deleted" : result.error);
            }}
          >
            <Trash2 size={16} strokeWidth={1.6} aria-hidden />
            <span>Delete</span>
          </button>
        ) : (
          <ReportMenu target={target} what="post" />
        )}
      </div>
    </li>
  );
}
