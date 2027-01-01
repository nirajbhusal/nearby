import { SiteLink as Link } from "@/components/SiteLink";
import { HOSTED } from "@/lib/community/config";
import { pageMeta } from "@/lib/site";

export const metadata = pageMeta(
  "Privacy · Nearby",
  "How Nearby and the Nearby Chrome extension handle saved places and preferences. Nothing is sold, and the extension does not send your data to a server.",
  "/privacy",
);

export default function PrivacyPage() {
  return (
    <main className="page-wrap about-wrap">
      <header>
        <h1 className="shout page-title">Privacy</h1>
        <p className="lede">Last updated {HOSTED ? "1 January 2027" : "29 December 2026"}.</p>
      </header>
      <div className="prose">
        <p>
          Nearby is a going-out guide. This page covers the Nearby website and the Nearby Chrome extension. It describes only what those products actually do.
        </p>
        <h2 className="shout">The Chrome extension</h2>
        <p>
          The extension shows places from the Nearby guide so you can search, filter, save a spot, and open it on the website or in Google Maps. It does not read the pages you visit, and it does not ask for your location, identity, or browsing history.
        </p>
        <p>On this browser, the extension stores:</p>
        <ul>
          <li>Places you save</li>
          <li>The last destination and bucket you picked</li>
          <li>Light or dark appearance</li>
          <li>Whether interface sounds are on</li>
        </ul>
        <p>
          That information stays in Chrome&rsquo;s local extension storage on your device. Nearby does not receive it, sell it, or use it for ads. Uninstalling the extension removes it. You can also clear saved places from the Saved tab.
        </p>
        <p>
          When you open a place on Nearby or in Google Maps, that site&rsquo;s own privacy policy applies. The extension does not add tracking to those links.
        </p>
        <h2 className="shout">The website</h2>
        <p>
          The public Nearby site is a static guide. Search and filters run in your browser. Saved plans, appearance, and sound preferences on the website stay on your device unless you turn on optional shared accounts. Shared accounts, when configured, are a separate website feature and are not used by the Chrome extension.
        </p>
        {HOSTED ? <SharedAccounts /> : null}
        <h2 className="shout">Limited Use</h2>
        <p>
          The Nearby Chrome extension does not use Google APIs that receive user data. If that ever changes, the use of information received from Google APIs will adhere to the Chrome Web Store User Data Policy, including the Limited Use requirements.
        </p>
        <h2 className="shout">Contact</h2>
        <p>
          Questions about this policy or the Chrome extension can go to the project issues page:{" "}
          <a href="https://github.com/nirajbhusal/nearby/issues">github.com/nirajbhusal/nearby/issues</a>.
        </p>
        <p>
          <Link href="/about">About Nearby</Link>
        </p>
      </div>
    </main>
  );
}

/** Shown only on a build where shared accounts are switched on. It says what is kept then. */
function SharedAccounts() {
  return (
    <>
      <h2 className="shout">Your Nearby account</h2>
      <p>
        If you sign up, we keep your email and password to log you in, and your name, username, neighbourhood, colour, posts, ratings and
        reviews. Your email is never shown. Everything else in that list is public, so share what you&rsquo;re happy for anyone to read.
        Accounts are stored with Supabase, the company that runs our database, on its servers.
      </p>
      <h2 className="shout">If you add or claim a place</h2>
      <p>
        The place&rsquo;s own details are public once it&rsquo;s live: its name, area, hours, phone, website and Instagram. We don&rsquo;t show
        who sent them.
      </p>
      <p>
        When you claim a place we also ask for your name, your phone number, how you&rsquo;re connected to it, and where we can find the
        place&rsquo;s own number. Only you and the people who check claims for Nearby can see those. We use them to check the claim and to reach
        you about the place, and for nothing else.
      </p>
      <ul>
        <li>If we turn a claim down, your name, phone number and notes are deleted at that moment.</li>
        <li>If you&rsquo;re verified, we keep them for as long as you run the place on Nearby.</li>
        <li>Take a claim back, or give a place up, and they&rsquo;re deleted straight away.</li>
      </ul>
    </>
  );
}
