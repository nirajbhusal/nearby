"use client";

import { useState } from "react";
import { Star, ThumbsUp, Trash2 } from "lucide-react";
import { DeviceNote, JoinPrompt, MemberAvatar, ReportMenu, StarInput, Stars, useNow } from "@/components/community/parts";
import { community } from "@/lib/community/backend";
import {
  DISH_MAX,
  REVIEW_MAX,
  REVIEW_TAGS,
  currentMember,
  hasLiked,
  likeCount,
  placeReviews,
  scorePlaces,
  timeAgo,
} from "@/lib/community/logic";
import { useCommunity } from "@/lib/community/store";
import { useBusiness } from "@/lib/business/store";
import type { Review, ReviewTag } from "@/lib/community/types";
import type { Bucket } from "@/lib/spots/types";
import { showToast } from "@/lib/toast";

const TAG_LABEL = new Map(REVIEW_TAGS.map((tag) => [tag.id, tag.label]));

/** Reviews and ratings for one place: the summary, your own review, and everyone else's. */
export function PlaceReviews({ placeId, placeName, bucket, next }: { placeId: string; placeName: string; bucket: Bucket; next: string }) {
  const state = useCommunity();
  const now = useNow();
  const member = currentMember(state);
  const reviews = placeReviews(state, placeId);
  const score = scorePlaces(state).get(placeId) ?? null;
  const mine = member ? (state.reviews.find((row) => row.placeId === placeId && row.authorId === member.id) ?? null) : null;
  const [editing, setEditing] = useState(false);
  const runsIt = useBusiness().myClaims.some((claim) => claim.placeId === placeId && claim.status === "verified");

  return (
    <section id="reviews" className="cm-reviews" aria-labelledby={`reviews-${placeId}`}>
      <div className="cm-reviews-head">
        <h3 id={`reviews-${placeId}`}>Ratings and reviews</h3>
        {score?.average != null ? (
          <p className="cm-score">
            <Stars value={score.average} />
            <strong className="tabular">{score.average.toFixed(1)}</strong>
            <span>
              {score.count} {score.count === 1 ? "review" : "reviews"}
            </span>
          </p>
        ) : (
          <p className="cm-score">
            <span>Nobody&rsquo;s called it yet</span>
          </p>
        )}
      </div>

      {!member ? <JoinPrompt action="rate this place" next={next} /> : null}

      {member && !runsIt && (!mine || editing) ? (
        <ReviewForm
          key={mine?.id ?? "new"}
          placeId={placeId}
          placeName={placeName}
          bucket={bucket}
          existing={mine}
          onDone={() => setEditing(false)}
        />
      ) : null}

      {reviews.length > 0 ? (
        <ul className="cm-review-list">
          {reviews.map((review) => {
            const target = { type: "review" as const, id: review.id };
            const own = member?.id === review.authorId;
            const liked = hasLiked(state, target);
            const likes = likeCount(state, target);
            return (
              <li key={review.id} className="cm-review">
                <div className="cm-byline">
                  <MemberAvatar name={review.authorName} color={review.authorColor} />
                  <div className="cm-byline-copy">
                    <strong>{own ? "Your review" : review.authorName}</strong>
                    <small>
                      @{review.authorHandle}
                      {now ? ` · ${timeAgo(review.updatedAt, now)}` : ""}
                    </small>
                  </div>
                  <Stars value={review.stars} />
                </div>
                {review.dish ? <p className="cm-dish">Had: {review.dish}</p> : null}
                {review.text ? <p className="cm-text">{review.text}</p> : null}
                {review.tags.length > 0 ? (
                  <p className="cm-tags">
                    {review.tags.map((tag) => (
                      <span key={tag} className="plug-pill">
                        {TAG_LABEL.get(tag)}
                      </span>
                    ))}
                  </p>
                ) : null}
                <div className="cm-actions">
                  <button
                    type="button"
                    className={liked ? "cm-action is-on" : "cm-action"}
                    aria-pressed={liked}
                    onClick={async () => {
                      const result = await community.toggleLike(target);
                      if (!result.ok) showToast(result.error);
                    }}
                  >
                    <ThumbsUp size={16} strokeWidth={1.6} aria-hidden />
                    <span>Same{likes > 0 ? ` · ${likes}` : ""}</span>
                  </button>
                  {own ? (
                    <>
                      <button type="button" className="cm-action" onClick={() => setEditing(true)}>
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        className="cm-action"
                        onClick={async () => {
                          const result = await community.deleteReview(review.id);
                          showToast(result.ok ? "Review deleted" : result.error);
                        }}
                      >
                        <Trash2 size={16} strokeWidth={1.6} aria-hidden />
                        <span>Delete</span>
                      </button>
                    </>
                  ) : (
                    <ReportMenu target={target} what="review" />
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      ) : null}
      <DeviceNote />
    </section>
  );
}

/** Near the top of a place: its rating, and one tap to add yours. */
export function RateLine({ placeId }: { placeId: string }) {
  const score = scorePlaces(useCommunity()).get(placeId) ?? null;
  return (
    <span className="rate-line">
      {score?.average != null ? (
        <>
          <Stars value={score.average} size={16} />
          <strong className="tabular">{score.average.toFixed(1)}</strong>
        </>
      ) : null}
      <button type="button" className="chip" onClick={() => document.getElementById("reviews")?.scrollIntoView({ block: "start", behavior: "smooth" })}>
        <Star size={16} strokeWidth={2.2} aria-hidden />
        Rate and review
      </button>
    </span>
  );
}

function ReviewForm({
  placeId,
  placeName,
  bucket,
  existing,
  onDone,
}: {
  placeId: string;
  placeName: string;
  bucket: Bucket;
  existing: Review | null;
  onDone: () => void;
}) {
  const [stars, setStars] = useState<number>(existing?.stars ?? 0);
  const [dish, setDish] = useState(existing?.dish ?? "");
  const [text, setText] = useState(existing?.text ?? "");
  const [tags, setTags] = useState<ReviewTag[]>(existing?.tags ?? []);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    const result = await community.saveReview({ placeId, stars, dish, text, tags });
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setError(null);
    showToast(existing ? "Verdict updated" : "Verdict in. Nice one.");
    onDone();
  }

  return (
    <form className="cm-form" onSubmit={submit}>
      <p className="cm-form-title">{existing ? "Change your verdict" : `So, how was ${placeName}?`}</p>
      <StarInput value={stars} onChange={setStars} />
      {bucket === "eat" ? (
        <label className="cm-field">
          <span>What did you order? (optional)</span>
          <input
            className="cm-input"
            value={dish}
            maxLength={DISH_MAX}
            onChange={(event) => setDish(event.target.value)}
            placeholder="Jhol momo, flat white"
            autoComplete="off"
          />
        </label>
      ) : null}
      <label className="cm-field">
        <span>Spill it (optional)</span>
        <textarea
          className="cm-input cm-textarea"
          value={text}
          maxLength={REVIEW_MAX}
          rows={3}
          onChange={(event) => setText(event.target.value)}
          placeholder="What should a friend know before they go?"
        />
      </label>
      <div className="chip-wrap" role="group" aria-label="This place is">
        {REVIEW_TAGS.filter((tag) => tag.id !== "work" || tags.includes("work")).map((tag) => {
          const on = tags.includes(tag.id);
          return (
            <button
              key={tag.id}
              type="button"
              aria-pressed={on}
              className="chip"
              onClick={() => setTags(on ? tags.filter((id) => id !== tag.id) : [...tags, tag.id])}
            >
              {tag.label}
            </button>
          );
        })}
      </div>
      {error ? (
        <p className="cm-error" role="alert">
          {error}
        </p>
      ) : null}
      <div className="cm-form-foot">
        <span className="cm-count tabular">
          {text.length}/{REVIEW_MAX}
        </span>
        {existing ? (
          <button type="button" className="btn-secondary" onClick={onDone}>
            Cancel
          </button>
        ) : null}
        <button type="submit" className="btn-primary" disabled={busy}>
          {existing ? "Update it" : "Post it"}
        </button>
      </div>
    </form>
  );
}
