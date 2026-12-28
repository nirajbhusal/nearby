import { OldLink } from "@/components/OldLink";
import { CITIES } from "@/lib/spots/buckets";

export const metadata = { title: "Places to live · Nearby", robots: { index: false } };
export const dynamicParams = false;

export function generateStaticParams() {
  return CITIES.map((city) => ({ city: city.id }));
}

export default async function OldNomadCityPage({ params }: { params: Promise<{ city: string }> }) {
  const { city } = await params;
  return <OldLink to="/live" set={{ city }} />;
}
