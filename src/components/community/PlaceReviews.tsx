"use client";

import { useState } from "react";
import { ThumbsUp, Trash2 } from "lucide-react";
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
import type { Review, ReviewTag } from "@/lib/community/types";
import { showToast } from "@/lib/toast";

const TAG_LABEL = new Map(REVIEW_TAGS.map((tag) => [tag.id, tag.label]));

/** Reviews and ratings for one place: the summary, your own review, and everyone else's. */
export function PlaceReviews({ placeId, placeName, next }: { placeId: string; placeName: string; next: string }) {
  const state = useCommunity();
  const now = useNow();
  const member = currentMember(state);
  const reviews = placeReviews(state, placeId);
  const score = scorePlaces(state).get(placeId) ?? null;
  const mine = member ? (state.reviews.find((row) => row.placeId === placeId && row.authorId === member.id) ?? null) : null;
  const [editing, setEditing] = useState(false);

  return (
    <section className="cm-reviews" aria-labelledby={`reviews-${placeId}`}>
      <div className="cm-reviews-head">
        <h3 id={`reviews-${placeId}`}>Reviews</h3>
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
            <span>No reviews yet</span>
          </p>
        )}
      </div>

      {!member ? <JoinPrompt action="review this place" next={next} /> : null}

      {member && (!mine || editing) ? (
        <ReviewForm
          key={mine?.id ?? "new"}
          placeId={placeId}
          placeName={placeName}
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
                    <span>Helpful{likes > 0 ? ` · ${likes}` : ""}</span>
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

function ReviewForm({
  placeId,
  placeName,
  existing,
  onDone,
}: {
  placeId: string;
  placeName: string;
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
    showToast(existing ? "Review updated" : "Review saved");
    onDone();
  }

  return (
    <form className="cm-form" onSubmit={submit}>
      <p className="cm-form-title">{existing ? "Edit your review" : `How was ${placeName}?`}</p>
      <StarInput value={stars} onChange={setStars} />
      <label className="cm-field">
        <span>What did you have? (optional)</span>
        <input
          className="cm-input"
          value={dish}
          maxLength={DISH_MAX}
          onChange={(event) => setDish(event.target.value)}
          placeholder="Jhol momo, flat white"
          autoComplete="off"
        />
      </label>
      <label className="cm-field">
        <span>Your review (optional)</span>
        <textarea
          className="cm-input cm-textarea"
          value={text}
          maxLength={REVIEW_MAX}
          rows={3}
          onChange={(event) => setText(event.target.value)}
          placeholder="What should someone know before they go?"
        />
      </label>
      <div className="chip-wrap" role="group" aria-label="This place is">
        {REVIEW_TAGS.map((tag) => {
          const on = tags.includes(tag.id);
          return (
            <button
              key={tag.id}
              type="button"
              aria-pressed={on}
              className={on ? "chip chip-on" : "chip"}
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
          {existing ? "Update review" : "Save review"}
        </button>
      </div>
    </form>
  );
}
