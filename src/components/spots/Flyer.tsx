import { GLYPHS, glyphFor, type GlyphId } from "@/components/spots/glyphs";
import type { Bucket, Spot } from "@/lib/spots/types";

/** Same place, same flyer: the look is picked from the id, not at random. */
function seed(id: string): number {
  let hash = 2166136261;
  for (let index = 0; index < id.length; index += 1) hash = Math.imul(hash ^ id.charCodeAt(index), 16777619);
  return hash >>> 0;
}

function rays(): string {
  let path = "";
  for (let index = 0; index < 12; index += 1) {
    const from = (index * Math.PI) / 6;
    const to = from + Math.PI / 12;
    path += `M50 50L${(50 + 80 * Math.cos(from)).toFixed(1)} ${(50 + 80 * Math.sin(from)).toFixed(1)}L${(50 + 80 * Math.cos(to)).toFixed(1)} ${(50 + 80 * Math.sin(to)).toFixed(1)}Z`;
  }
  return path;
}

function checks(): string {
  let path = "";
  for (let row = 0; row < 5; row += 1) {
    for (let col = row % 2; col < 5; col += 2) path += `M${col * 20} ${row * 20}h20v20h-20z`;
  }
  return path;
}

const RAYS = rays();
const CHECKS = checks();
const DOTS = Array.from({ length: 25 }, (_, index) => ({ x: 10 + (index % 5) * 20, y: 10 + Math.floor(index / 5) * 20 }));

function Backdrop({ index }: { index: number }) {
  if (index === 0) return <path d={RAYS} />;
  if (index === 1) return <path d={CHECKS} />;
  if (index === 2) return DOTS.map((dot) => <circle key={`${dot.x}-${dot.y}`} cx={dot.x} cy={dot.y} r="5" />);
  if (index === 3) return <path d="M-10 0h20l-10 100h-20zM30 0h20l-10 100H20zM70 0h20l-10 100H60zM110 0h20l-10 100h-20z" />;
  if (index === 4) return <circle cx="50" cy="50" r="40" />;
  return <path d="M0 62c12-12 22-12 34 0s22 12 34 0 22-12 34 0v40H0z" />;
}

export function Flyer({ glyph, bucket, look, className = "" }: { glyph: GlyphId; bucket: Bucket; look: number; className?: string }) {
  return (
    <span className={`flyer ${className}`} data-bucket={bucket} data-tone={look % 3} aria-hidden>
      <svg viewBox="0 0 100 100">
        <g className="flyer-back">
          <Backdrop index={Math.floor(look / 3) % 6} />
        </g>
        <g transform="translate(17 17) scale(1.03)" dangerouslySetInnerHTML={{ __html: GLYPHS[glyph] }} />
      </svg>
    </span>
  );
}

export function SpotFlyer({ spot, className }: { spot: Spot; className?: string }) {
  return <Flyer glyph={glyphFor(spot)} bucket={spot.bucket} look={seed(spot.id)} className={className} />;
}

export function Glyph({ id, className }: { id: GlyphId; className?: string }) {
  return <svg className={className ? `glyph ${className}` : "glyph"} viewBox="0 0 64 64" aria-hidden dangerouslySetInnerHTML={{ __html: GLYPHS[id] }} />;
}
