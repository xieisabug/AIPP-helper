// Hide both the connection and its dependent guide until the service passes a live probe.
const paused = new Set(["redis-docs", "new-relic"]);
const needsExtendedOAuth = new Set(["make", "adobe-developers", "metabase", "hubspot"]);

export function availableApp(id: string, extended: boolean): boolean {
    return !paused.has(id) && (extended || !needsExtendedOAuth.has(id));
}
