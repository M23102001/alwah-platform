export function AlwahLogo({ size = 40 }: { size?: number }) {
  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0 rounded-full overflow-hidden shadow-lg alwah-glow ring-2 ring-[#D4AF37]/80 bg-[#064E3B]"
      style={{ width: size, height: size }}
    >
      <img
        src="/logo-alwah.jpg"
        alt="أكاديمية ألواح"
        className="w-full h-full object-cover"
      />
      <span className="alwah-shimmer-overlay pointer-events-none" />
    </div>
  );
}
