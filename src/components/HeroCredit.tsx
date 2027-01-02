export function HeroCredit({ artist }: { artist: string | null }) {
  if (!artist) return null;
  return (
    <p className="hero-credit">
      <span className="fab-logo" />
      <span>Illustration by {artist}</span>
    </p>
  );
}
