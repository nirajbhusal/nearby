/** A scalloped ring: arcs that bulge outward between evenly spaced points. */
function petals(cx: number, cy: number, radius: number, count: number, turn = 0): string {
  const point = (index: number) => {
    const angle = turn + (index * 2 * Math.PI) / count;
    return `${(cx + radius * Math.cos(angle)).toFixed(2)} ${(cy + radius * Math.sin(angle)).toFixed(2)}`;
  };
  const bulge = (radius * Math.sin(Math.PI / count) * 1.06).toFixed(2);
  let path = `M${point(0)}`;
  for (let index = 1; index <= count; index += 1) path += `A${bulge} ${bulge} 0 0 1 ${point(index)}`;
  return `${path}Z`;
}

export const MARIGOLD_BOX = "-11 -14 48 48";
const OUTER = petals(13, 10, 19.4, 12);
const INNER = petals(13, 10, 15.4, 12, Math.PI / 12);

/** The flower head behind the face. Marigolds are what Nepal hangs up when it celebrates. */
export function MarigoldHead() {
  return (
    <>
      <path className="mari-outer" d={OUTER} />
      <path className="mari-inner" d={INNER} />
    </>
  );
}

export function MarigoldGrin() {
  return <path className="mari-grin" d="M5.500 18.500c4.500 1.600 10.500 1.600 15 0-.6 5.200-3.600 8-7.500 8s-6.900-2.800-7.500-8z" />;
}

/** The Nearby mark: a grinning marigold. */
export function BrandMark({ className, title }: { className?: string; title?: string }) {
  return (
    <svg
      className={className ? `brand-mark ${className}` : "brand-mark"}
      viewBox={MARIGOLD_BOX}
      role={title ? "img" : "presentation"}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      <MarigoldHead />
      <g className="mari-eye">
        <rect x="3.500" y="1" width="7" height="12.500" rx="3.500" />
        <circle className="mari-glint" cx="8.200" cy="4.600" r="1.300" />
      </g>
      <g className="mari-eye">
        <rect x="15.500" y="1" width="7" height="12.500" rx="3.500" />
        <circle className="mari-glint" cx="20.200" cy="4.600" r="1.300" />
      </g>
      <MarigoldGrin />
      <g className="mari-party" aria-hidden>
        <path className="mari-hat" d="M13.2 -13.2 6.4 1.2h13.8z" />
        <path className="mari-hat-band" d="M6.1 0.4h14.4v2.3H6.1z" />
        <circle className="mari-pom" cx="13.2" cy="-13.4" r="1.7" />
        <path className="mari-spark" d="M-6.2 -6.4  -5.4 -4.2 -3.2 -3.4 -5.4 -2.6 -6.2 -0.4 -7 -2.6 -9.2 -3.4 -7 -4.2z" />
        <path className="mari-spark" d="M31.4 -4.8 32  -3.2 33.6 -2.6 32 -2 31.4 -0.4 30.8 -2 29.2 -2.6 30.8 -3.2z" />
      </g>
    </svg>
  );
}

/** Mark and name together. The name is live text in the display face. */
export function BrandLockup() {
  return (
    <>
      <BrandMark />
      <span className="brand-word">nearby</span>
    </>
  );
}
