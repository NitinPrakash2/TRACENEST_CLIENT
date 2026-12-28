/**
 * TraceNest brand mark (transparent PNG — zero white border).
 */
export default function TraceNestLogo({ size = 32, className = '' }) {
  return (
    <img
      src="/tracenest-mark.png?v=3"
      alt="TraceNest"
      width={size}
      height={size}
      style={{ width: size, height: size }}
      className={`shrink-0 select-none object-contain ${className}`}
      draggable={false}
    />
  );
}
