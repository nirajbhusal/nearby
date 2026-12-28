"use client";

import { useEffect } from "react";
import { PeekEmpty } from "@/components/peek/Peek";
import { toHref } from "@/components/SiteLink";

const NONE: Record<string, string> = {};

/**
 * Keeps links shared before the four buckets working. The site is static files,
 * so the hop happens in the browser. `rename` maps old query names to new ones.
 */
export function OldLink({ to, set = NONE, rename = NONE }: { to: string; set?: Record<string, string>; rename?: Record<string, string> }) {
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    for (const [from, name] of Object.entries(rename)) {
      const value = params.get(from);
      params.delete(from);
      if (value) params.set(name, value);
    }
    for (const [name, value] of Object.entries(set)) params.set(name, value);
    const query = params.toString();
    window.location.replace(toHref(`${to}${query ? `?${query}` : ""}`));
  }, [to, set, rename]);
  return (
    <main className="page-wrap">
      <PeekEmpty state="looking">
        <p>
          The party moved. <a href={toHref(to)}>Follow us</a>
        </p>
      </PeekEmpty>
    </main>
  );
}
