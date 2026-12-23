// Session metrics (SIMULATED). "truth" is scripted ground truth, which only exists because this is a simulation.
export function computeMetrics(cases) {
  const held = cases.filter((c) => c.holdEndsAt != null);
  const answered = cases.filter((c) => c.contact.answeredAt != null);
  const legitHeld = held.filter((c) => c.truth === 'legit');
  const legitResolved = legitHeld.filter((c) => c.resolvedAt != null && c.status === 'released');
  const avg = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
  return {
    scored: cases.length,
    held: held.length,
    avgContactResponseMs: avg(answered.map((c) => c.contact.answeredAt - c.contact.notifiedAt)),
    falseHoldRate: held.length ? legitHeld.length / held.length : null,
    falseHolds: legitHeld.length,
    legitResolutionMs: avg(legitResolved.map((c) => c.resolvedAt - c.createdAt)),
    released: cases.filter((c) => c.status === 'released').length,
    cancelled: cases.filter((c) => c.status === 'cancelled').length,
  };
}
