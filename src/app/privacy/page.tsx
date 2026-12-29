import { SiteLink as Link } from "@/components/SiteLink";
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
        <p className="lede">Last updated 29 December 2026.</p>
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
        <h2 className="shout">Limited Use</h2>
        <p>
          The Nearby Chrome extension does not use Google APIs that receive user data. If that ever changes, the use of information received from Google APIs will adhere to the Chrome Web Store User Data Policy, including the Limited Use requirements.
        </p>
        <h2 className="shout">Contact</h2>
        <p>
          No public support email is published in the Nearby repository yet. Use the project page at{" "}
          <a href="https://github.com/nirajbhusal/nearby">github.com/nirajbhusal/nearby</a> until a contact address is added here.
        </p>
        <p>
          <Link href="/about">About Nearby</Link>
        </p>
      </div>
    </main>
  );
}
