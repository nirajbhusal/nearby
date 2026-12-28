import { OldLink } from "@/components/OldLink";

export const metadata = { title: "Places to live · Nearby", robots: { index: false } };

const RENAME = { stay: "id" };

export default function OldNomadPage() {
  return <OldLink to="/live" rename={RENAME} />;
}
