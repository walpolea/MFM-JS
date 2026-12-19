export function averageEventRate(eventCount: number, siteCount: number, elapsedMilliseconds: number): number {
  if (eventCount <= 0 || siteCount <= 0 || elapsedMilliseconds <= 0) return 0;
  return eventCount / siteCount / (elapsedMilliseconds / 1000);
}
