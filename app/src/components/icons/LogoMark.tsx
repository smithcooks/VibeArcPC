import markSvg from '@/assets/logo-mark.svg?raw';

// VibeArc's mark, the same file the desktop app ships. The artwork is a
// raster of the shipped icon, so it keeps its own colours and the wrapper
// just sizes it to a square.
const markup = markSvg.replace(/width="\d+" height="\d+"/, 'width="100%" height="100%"');

export function LogoMark({ size = 20, className }: { size?: number; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={className}
      style={{ display: 'inline-flex', width: size, height: size }}
      dangerouslySetInnerHTML={{ __html: markup }}
    />
  );
}
