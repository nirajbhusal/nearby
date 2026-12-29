import { notFound } from "next/navigation";
import { EventScreen } from "@/components/happenings/EventScreen";
import { HAPPENINGS, happeningById } from "@/lib/happenings";
import { pageMeta } from "@/lib/site";

export const dynamicParams = false;

export function generateStaticParams() {
  return HAPPENINGS.map((item) => ({ id: item.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const item = happeningById(id);
  if (!item) return { title: "Event · Nearby" };
  return pageMeta(`${item.name} · Nearby`, item.line, `/happening/${item.id}/`, `share/${item.id}.png`);
}

export default async function HappeningPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const item = happeningById(id);
  if (!item) notFound();
  return <EventScreen item={item} />;
}
