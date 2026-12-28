import { Peek } from "@/components/peek/Peek";
import { toHref } from "@/components/SiteLink";
import { BUCKETS } from "@/lib/spots/buckets";

export const metadata = { title: "Wrong party · Nearby" };

export default function NotFound() {
  return (
    <main className="page-wrap lost">
      <Peek size={132} state="empty" />
      <h1 className="shout">Wrong party.</h1>
      <p>Nothing&rsquo;s happening at this address. Try one of these instead.</p>
      <p className="lost-links">
        {BUCKETS.map((bucket) => (
          <a key={bucket.id} className="chip" data-bucket={bucket.id} href={toHref(bucket.href)}>
            {bucket.label}
          </a>
        ))}
      </p>
    </main>
  );
}
