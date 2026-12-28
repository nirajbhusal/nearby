"use client";

import { ChevronRight, MessageCircle, Trophy, UserPlus } from "lucide-react";
import { toHref } from "@/components/SiteLink";
import { MemberAvatar } from "@/components/community/parts";
import { groupById } from "@/lib/community/groups";
import { currentMember } from "@/lib/community/logic";
import { useCommunity } from "@/lib/community/store";

/** Profile section: your Nearby account and what you have added. */
export function CommunityCard() {
  const state = useCommunity();
  const member = currentMember(state);
  const posts = member ? state.posts.filter((post) => post.authorId === member.id).length : 0;
  const reviews = member ? state.reviews.filter((review) => review.authorId === member.id).length : 0;
  const group = groupById(member?.groupId);

  return (
    <section className="settings-group" aria-labelledby="profile-community">
      <h2 id="profile-community">Your crew</h2>
      <div className="settings-list">
        {member ? (
          <a className="settings-row" href={toHref("/join")}>
            <MemberAvatar name={member.name} color={member.color} />
            <span className="settings-copy">
              <strong>@{member.handle}</strong>
              <small>
                {[group?.name, `${posts} ${posts === 1 ? "post" : "posts"}`, `${reviews} ${reviews === 1 ? "review" : "reviews"}`]
                  .filter(Boolean)
                  .join(" · ")}
              </small>
            </span>
            <ChevronRight size={18} strokeWidth={2.2} aria-hidden />
          </a>
        ) : (
          <a className="settings-row" href={toHref("/join?next=%2Fprofile")}>
            <span className="settings-icon" aria-hidden>
              <UserPlus size={18} strokeWidth={2.2} />
            </span>
            <span className="settings-copy">
              <strong>Join in or log in</strong>
              <small>Post, like and rate the places you love</small>
            </span>
            <ChevronRight size={18} strokeWidth={2.2} aria-hidden />
          </a>
        )}
        <a className="settings-row" href={toHref("/feed")}>
          <span className="settings-icon" aria-hidden>
            <MessageCircle size={18} strokeWidth={2.2} />
          </span>
          <span className="settings-copy">
            <strong>The buzz</strong>
            <small>What your neighbourhood is up to</small>
          </span>
          <ChevronRight size={18} strokeWidth={2.2} aria-hidden />
        </a>
        <a className="settings-row" href={toHref("/best")}>
          <span className="settings-icon" aria-hidden>
            <Trophy size={18} strokeWidth={2.2} />
          </span>
          <span className="settings-copy">
            <strong>Top picks</strong>
            <small>Best momo, best hangouts, best everything</small>
          </span>
          <ChevronRight size={18} strokeWidth={2.2} aria-hidden />
        </a>
      </div>
    </section>
  );
}
