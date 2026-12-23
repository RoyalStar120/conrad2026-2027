// Makes a random fictional payment, normal or odd, to test how Scamdog compares it with Rose's history.
// The label ("normal" / "odd") is never given to the scoring engine. Pure: pass in the random function.
import { median } from './history.js';

const PEOPLE = ['Alder & Finch Studio', 'Casey Merrow', 'Brindle Garden Shop', 'Robin Tarrant', 'Pell Street Repairs', 'Jules Hartwick'];
const pick = (r, a) => a[Math.floor(r() * a.length)];
const between = (r, a, b) => Math.round(a + r() * (b - a));

/** @returns { kind:'normal'|'odd', what, payment:{payeeId, payeeName, amount, type, isNew} } */
export function randomPayment(history, { random: r = Math.random, max = Infinity } = {}) {
  const named = history.filter((h) => h.payeeName);
  const ids = [...new Set(named.map((h) => h.payeeId))];
  const id = pick(r, ids);
  const of = named.filter((h) => h.payeeId === id);
  const usual = median(of.map((h) => h.amount));
  const known = { payeeId: id, payeeName: of[0].payeeName, type: of[0].type, isNew: false };
  const stranger = () => { const n = pick(r, PEOPLE); return { payeeId: 'new-' + n.toLowerCase().replace(/[^a-z0-9]+/g, '-'), payeeName: n, isNew: true }; };
  const make = (kind, what, payment) => ({ kind, what, payment: { ...payment, amount: Math.max(1, Math.min(payment.amount, Math.floor(max))) } });

  if (r() < 0.5) {
    let amount = between(r, usual * 0.85, usual * 1.15);
    while (of.some((h) => h.amount === amount)) amount += 1; // an exact repeat is its own test, below
    return make('normal', 'A usual payment', { ...known, amount });
  }
  const latest = [...named].sort((a, b) => b.at - a.at)[0];
  return pick(r, [
    () => make('odd', 'Far more than usual to a saved payee', { ...known, amount: between(r, usual * 5 + 100, usual * 9 + 100) }),
    () => make('odd', 'The same payment again', { payeeId: latest.payeeId, payeeName: latest.payeeName, type: latest.type, isNew: false, amount: latest.amount }),
    () => make('odd', 'Someone new', { ...stranger(), type: 'p2p', amount: between(r, 120, 700) }),
    () => make('odd', 'A big wire to someone new', { ...stranger(), type: 'wire', amount: between(r, 3000, 9000) }),
    () => make('odd', 'Gift cards', { ...stranger(), type: 'giftcard', amount: between(r, 400, 1500) }),
  ])();
}
