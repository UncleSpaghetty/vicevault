export function VehicleCardSkeleton({ large = false }: { large?: boolean }) {
  return (
    <div
      className={`vehicle-card skeleton-card ${large ? 'skeleton-card--large' : ''}`}
      aria-hidden="true"
    >
      <div className="skeleton skeleton--image" />
      <div className="skeleton-card__body">
        <div className="skeleton skeleton--title" />
        <div className="skeleton skeleton--text" />
      </div>
    </div>
  );
}

export function AppLoading() {
  return (
    <main className="page page--loading" aria-busy="true" aria-label="Loading ViceVault">
      <div className="loading-brand">
        <img src="/pwa-192.png" alt="" width="72" height="72" />
        <span>
          VICE<span>VAULT</span>
        </span>
      </div>
      <div className="skeleton-grid">
        {Array.from({ length: 6 }, (_, index) => (
          <VehicleCardSkeleton key={index} />
        ))}
      </div>
    </main>
  );
}
