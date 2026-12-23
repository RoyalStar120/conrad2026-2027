// Compares one payment with the customer's own past payments (SIMULATED). Pure functions, no I/O.
// It answers: does this fit what this customer usually does? risk.js turns the answers into points.
export const DAY_MS = 86_400_000;

export function median(nums) {
  if (!nums.length) return 0;
  const s = [...nums].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
const usd = (n) => '$' + Math.round(n).toLocaleString('en-US');
export const agoText = (ms) => { const d = Math.floor(ms / DAY_MS); return d < 1 ? 'earlier today' : d === 1 ? 'yesterday' : `${d} days ago`; };

/**
 * @param payment { payeeId, payeeName, amount, type, at }
 * @param ctx     { history:[{payeeId, amount, type?, at}], baselineAmounts, knownPayees }
 * @param config  riskConfig.json (uses .patterns, .amount and .typeLabels)
 * @returns facts used for scoring, plus rows:[{id, label, usual, now, fits}] to show people
 */
export function compareToHistory(payment, ctx, config) {
  const { history = [], knownPayees = [] } = ctx;
  const { baselineAmounts = history.map((h) => h.amount) } = ctx;
  const p = config.patterns;
  const now = payment.at ?? 0;
  const past = history.filter((h) => h.at <= now);
  const same = past.filter((h) => h.payeeId === payment.payeeId).sort((a, b) => a.at - b.at);
  const known = knownPayees.includes(payment.payeeId);
  const typical = median(baselineAmounts);

  // The payee's own usual amount. Only for payees the customer already trusted before today:
  // a scammer's earlier, smaller asks must never become "normal".
  const payeeUsual = known && same.length ? median(same.map((h) => h.amount)) : null;
  const payeeRatio = payeeUsual ? payment.amount / payeeUsual : null;
  const aboveUsual = payeeUsual != null && payeeRatio >= p.payeeRatio && payment.amount - payeeUsual >= p.payeeMinExtra;

  // The same bill paid twice.
  const repeat = known ? [...same].reverse().find((h) => h.amount === payment.amount && now - h.at <= p.repeatDays * DAY_MS) ?? null : null;

  // Several different new people paid within a day.
  const newToday = new Set(past.filter((h) => !knownPayees.includes(h.payeeId) && h.payeeId !== payment.payeeId && now - h.at <= p.newPayeeHours * 3_600_000).map((h) => h.payeeId));
  const newPayees = !known && !same.length ? newToday.size + 1 : 0;

  const types = [...new Set(past.map((h) => h.type).filter(Boolean))];
  const label = (t) => config.typeLabels[t] ?? t;
  const usual = payeeUsual ?? typical;
  const times = usual > 0 ? payment.amount / usual : null;
  const rows = [
    { id: 'payee', label: 'Who', usual: same.length ? `Paid ${same.length} time${same.length > 1 ? 's' : ''} before` : 'Never paid before', now: payment.payeeName ?? '', fits: known },
    ...(times == null ? [] : [{
      id: 'amount', label: 'Amount', usual: `Usually about ${usd(usual)}${payeeUsual ? ' here' : ''}`,
      now: `${usd(payment.amount)}${times >= 2 ? `, ${times >= 10 ? Math.round(times) : times.toFixed(1)}× the usual` : ''}`,
      fits: payeeUsual ? !aboveUsual && payment.amount / typical < config.amount.veryHighRatio : times < config.amount.highRatio,
    }]),
    ...(types.length ? [{ id: 'type', label: 'How', usual: types.includes(payment.type) ? 'Used before' : 'Never used before', now: label(payment.type), fits: types.includes(payment.type) }] : []),
    ...(repeat ? [{ id: 'repeat', label: 'When', usual: `Same amount paid ${agoText(now - repeat.at)}`, now: 'Again now', fits: false }] : []),
  ];
  return { typical, payeeUsual, payeeRatio, aboveUsual, repeat, newPayees, rows, fits: rows.every((r) => r.fits) };
}
