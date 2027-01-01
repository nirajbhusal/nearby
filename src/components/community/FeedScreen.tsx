"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Heart, MapPin, Trash2, X } from "lucide-react";
import { Glyph } from "@/components/spots/Flyer";
import { EmptyState } from "@/components/nepal/EmptyState";
import { toHref } from "@/components/SiteLink";
import { DeviceNote, JoinPrompt, MemberAvatar, ReportMenu, useNow } from "@/components/community/parts";
import { community } from "@/lib/community/backend";
import { GROUP_CITY_LABEL, NEARBY_GROUPS, groupById, groupsInCity, isGroupCity, type GroupCity } from "@/lib/community/groups";
import { POST_KINDS, POST_MAX, currentMember, feedPosts, hasLiked, likeCount, timeAgo } from "@/lib/community/logic";
import { useCommunity } from "@/lib/community/store";
import type { Member, Post, PostKind } from "@/lib/community/types";
import { HappeningList } from "@/components/home/Happenings";
import { bucketInfo } from "@/lib/spots/buckets";
import { useAddedSpots } from "@/lib/business/store";
import { searchSpots, spotById } from "@/lib/spots/data";
import { spotHref } from "@/lib/spots/query";
import { showToast } from "@/lib/toast";

const KIND_LABEL = new Map(POST_KINDS.map((kind) => [kind.id, kind.label]));
const CITIES: GroupCity[] = ["kathmandu", "pokhara"];

/** "The buzz": what people around you are posting, by neighbourhood group. */
export function FeedScreen() {
  const state = useCommunity();
  const member = currentMember(state);
  const now = useNow();
  const params = useSearchParams();
  const router = useRouter();

  const group = groupById(params.get("group"));
  const cityParam = params.get("city");
  const memberCity = groupById(member?.groupId)?.city;
  const city: GroupCity = isGroupCity(group?.city)
    ? group.city
    : cityParam === "pokhara"
      ? "pokhara"
      : cityParam === "kathmandu"
        ? "kathmandu"
        : isGroupCity(memberCity)
          ? memberCity
          : "kathmandu";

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

  return (
    <main className="page-wrap cm-page">
      <header className="page-hero section-hero">
        <div className="section-banner">
          <div className="section-hero-copy">
            <h1 className="shout page-title">The buzz</h1>
            <p className="lede">What everyone around you is eating, seeing and doing today.</p>
          </div>
          <Glyph id="vinyl" className="page-art" />
        </div>
      </header>

      <div className="seg" role="group" aria-label="City">
        {CITIES.map((id) => (
          <button key={id} type="button" aria-pressed={city === id} onClick={() => go({ city: id, groupId: null })}>
            {GROUP_CITY_LABEL[id]}
          </button>
        ))}
      </div>

      <div className="chip-row cm-groups" role="group" aria-label="Nearby groups">
        <button type="button" aria-pressed={!group} className="chip" onClick={() => go({ city, groupId: null })}>
          Everywhere
        </button>
        {groupsInCity(city).map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={group?.id === item.id}
            className="chip"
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
            title={`${where} is suspiciously quiet`}
            body="Get it started. Say what's on, what you just ate, or who's up for something."
          />
        ) : (
          <ul className="cm-feed">
            {posts.map((post) => (
              <PostCard key={post.id} post={post} now={now} />
            ))}
          </ul>
        )}
      </section>

      <HappeningList city={city} />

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
  const added = useAddedSpots();
  const place = spotById(placeId) ?? added.find((spot) => spot.id === placeId) ?? null;
  const matches = picking ? searchSpots(placeQuery, 6, added) : [];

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
    showToast("It's out there!");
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
            className="chip"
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
            <span>Tag a place</span>
          </button>
        )}
      </div>
      {picking && !place ? (
        <div className="cm-place-pick">
          <label className="cm-field">
            <span>Where is it?</span>
            <input
              className="cm-input"
              value={placeQuery}
              onChange={(event) => setPlaceQuery(event.target.value)}
              placeholder="Type a name, like Purple Haze"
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
                    <small>{[bucketInfo(item.bucket).label, item.area].filter(Boolean).join(" · ")}</small>
                  </span>
                </button>
              ))}
            </div>
          ) : placeQuery.trim().length >= 2 ? (
            <p className="fine">We don&rsquo;t have that one yet.</p>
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
          Shout it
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
  const added = useAddedSpots();
  const place = spotById(post.placeId) ?? added.find((spot) => spot.id === post.placeId) ?? null;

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
        <a className="cm-place-chip" href={toHref(spotHref(place))}>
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
