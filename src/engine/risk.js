// Scamdog risk engine (SIMULATED). Pure functions, no I/O.
// Scamdog only SCORES and EXPLAINS. It never holds, releases or moves money.

import { compareToHistory, median, agoText, DAY_MS } from './history.js';
export { median, DAY_MS };

// Small deterministic PRNG so "rule variation" is testable.
function rand(seed) {
  let t = (seed + 0x6d2b79f5) >>> 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** Thresholds for one payment. With variation on, they shift a little so scammers can't learn an exact line. */
export function thresholdsFor(config, { variation = false, seed = 0 } = {}) {
  const base = config.thresholds;
  if (!variation) return { medium: base.medium, high: base.high, varied: false };
  const j = config.variation.jitter;
  const shift = (r) => Math.round((r * 2 - 1) * j);
  return {
    medium: base.medium + shift(rand(seed * 2 + 1)),
    high: base.high + shift(rand(seed * 2 + 2)),
    varied: true,
  };
}

/**
 * Score one payment.
 * @param payment  { payeeId, payeeName, amount, type, at }
 * @param ctx      { history:[{payeeId, amount, type?, at}], baselineAmounts:number[], knownPayees:string[],
 *                   callActive:boolean (opt-in yes/no signal only), thresholds }
 * @param config   riskConfig.json
 * @returns        { score, level, reasons:[{id, points, plain, detail}], thresholds, typical, ratio, compare }
 */
export function scorePayment(payment, ctx, config) {
  const {
    history = [],
    baselineAmounts = history.map((h) => h.amount),
    knownPayees = [],
    callActive = false,
    thresholds = { ...config.thresholds, varied: false },
  } = ctx;
  const now = payment.at ?? 0;
  const w = config.weights;
  const reasons = [];

  const priors = history
    .filter((h) => h.payeeId === payment.payeeId && h.at <= now)
    .sort((a, b) => a.at - b.at);

  // 1. New payee
  if (!knownPayees.includes(payment.payeeId) && priors.length === 0) {
    reasons.push({
      id: 'new_payee',
      points: w.newPayee,
      plain: "You haven't paid this person or company before.",
      detail: 'Payee is not in known payees or payment history.',
    });
  }

  // Splitting check (used by signals 2 and 5): several payments to one NEW destination in a short window.
  const e = config.escalation;
  const splitPriors = knownPayees.includes(payment.payeeId)
    ? []
    : priors.filter((h) => now - h.at <= e.splitWindowHours * 3_600_000);
  const isSplit = splitPriors.length >= e.minSplitPriors;
  const windowTotal = splitPriors.reduce((s, h) => s + h.amount, 0) + payment.amount;

  // 2. Unusual amount vs this customer's own history (uses the combined total when payments are split)
  const compare = compareToHistory(payment, { history, baselineAmounts, knownPayees }, config);
  const { typical } = compare;
  const amountForRatio = isSplit ? windowTotal : payment.amount;
  const ratio = typical > 0 ? amountForRatio / typical : Infinity;
  const amountNote = isSplit ? ` (combined total ${fmt(windowTotal)})` : '';
  if (ratio >= config.amount.veryHighRatio) {
    reasons.push({
      id: 'amount_very_high',
      points: w.amountVeryHigh,
      plain: 'This is much bigger than your usual payments.',
      detail: `${ratio.toFixed(1)}× the customer's typical payment (${fmt(typical)})${amountNote}.`,
    });
  } else if (ratio >= config.amount.highRatio && !compare.aboveUsual) { // the payee's own usual amount (6) says it better
    reasons.push({
      id: 'amount_high',
      points: w.amountHigh,
      plain: 'This is bigger than your usual payments.',
      detail: `${ratio.toFixed(1)}× the customer's typical payment (${fmt(typical)})${amountNote}.`,
    });
  }

  // 3. Payment type
  const tw = config.typeWeights[payment.type] ?? 0;
  if (tw > 0) {
    reasons.push({
      id: `type_${payment.type}`,
      points: tw,
      plain: config.typeText[payment.type] ?? 'This kind of payment is hard to undo.',
      detail: `Payment type: ${config.typeLabels[payment.type] ?? payment.type}.`,
    });
  }

  // 4. Call-active flag (opt-in yes/no only, never call content)
  if (callActive === true) {
    reasons.push({
      id: 'call_active',
      points: w.callActive,
      plain: "You're on a phone call right now. Scammers often stay on the phone while you pay.",
      detail: 'Opt-in call signal = YES. (Yes/no only. No call audio or content.)',
    });
  }

  // 5. Escalation: (a) rising amounts to one destination over weeks, or (b) a payment split into pieces
  const recent = priors.filter((h) => now - h.at <= e.windowDays * DAY_MS);
  const amts = [...recent.map((h) => h.amount), payment.amount];
  // Not for saved payees: bills drift up a few dollars, and a real jump is already counted once by check 6.
  const rising = compare.payeeUsual == null && recent.length >= e.minPriorPayments && amts.every((a, i) => i === 0 || a > amts[i - 1]);
  if (rising) {
    reasons.push({
      id: 'escalation',
      points: w.escalation,
      plain: 'Your payments to this place keep getting bigger.',
      detail: `Rising transfers to the same payee: ${amts.map(fmt).join(' → ')} within ${e.windowDays} days.`,
    });
  } else if (isSplit) {
    const hours = Math.max(1, Math.round((now - splitPriors[0].at) / 3_600_000));
    reasons.push({
      id: 'escalation',
      points: w.escalation,
      plain: `You've sent several payments to the same place in a short time. Together they add up to ${fmt(windowTotal)}.`,
      detail: `Split pattern: ${splitPriors.length + 1} payments to one new payee in ${hours}h, total ${fmt(windowTotal)}.`,
    });
  }

  // 6. Much more than this customer usually pays this saved payee
  if (compare.aboveUsual) {
    reasons.push({
      id: 'payee_amount',
      points: w.payeeAmount,
      plain: `You usually pay them about ${fmt(compare.payeeUsual)}. This is ${fmt(payment.amount)}.`,
      detail: `${compare.payeeRatio.toFixed(1)}× the usual amount for this payee.`,
    });
  }

  // 7. The same payment again
  if (compare.repeat) {
    reasons.push({
      id: 'repeat',
      points: w.repeat,
      plain: `You already paid them ${fmt(payment.amount)} ${agoText(now - compare.repeat.at)}.`,
      detail: `Same payee and amount within ${config.patterns.repeatDays} days.`,
    });
  }

  // 8. Several different new payees in one day
  if (compare.newPayees >= config.patterns.newPayeeCount) {
    reasons.push({
      id: 'new_payees',
      points: w.newPayees,
      plain: `You've paid ${compare.newPayees} new people in one day. That's unusual for you.`,
      detail: `${compare.newPayees} first-time payees within ${config.patterns.newPayeeHours}h.`,
    });
  }

  const score = reasons.reduce((s, r) => s + r.points, 0);
  const level = score >= thresholds.high ? 'high' : score >= thresholds.medium ? 'medium' : 'low';
  return { score, level, reasons, thresholds, typical, ratio, compare };
}

function fmt(n) {
  return '$' + Math.round(n).toLocaleString('en-US');
}
