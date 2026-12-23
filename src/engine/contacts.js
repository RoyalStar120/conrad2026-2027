// Trusted-contact changes (SIMULATED). Pure functions.
// Rule H-7: a new contact has a waiting period. The customer and existing contacts are told right away.
// A contact still in the waiting period can never verify a payment.

const HOUR = 3_600_000;

export function initialContacts(customer) {
  const tc = customer.trustedContact;
  return [{ id: 'maya', name: tc.name, relation: tc.relation, phone: tc.phone, status: 'active', addedAt: -Infinity, activeAt: -Infinity }];
}

/** 'active' | 'waiting' | 'blocked' at time `now`. */
export function contactStatus(c, now) {
  if (c.status === 'blocked') return 'blocked';
  return now >= c.activeAt ? 'active' : 'waiting';
}

/** Returns { contacts, log } with the new contact in its waiting period. */
export function addContact(contacts, person, now, rules) {
  const activeAt = now + rules.contactCoolingOffHours * HOUR;
  const existing = contacts.filter((c) => contactStatus(c, now) === 'active').map((c) => c.name);
  return {
    contacts: [...contacts, { ...person, status: 'pending', addedAt: now, activeAt, acknowledged: false }],
    log: [
      { t: now, actor: 'Rose', text: `Asked to add ${person.name} as a trusted contact.`, kind: 'info' },
      { t: now, actor: 'Bank rules engine', text: `Rule H-7: ${person.name} is in a ${rules.contactCoolingOffHours}h waiting period and cannot verify payments.`, kind: 'hold' },
      { t: now, actor: 'Bank rules engine', text: `Notified Rose and the existing trusted contact${existing.length > 1 ? 's' : ''} (${existing.join(', ')}).`, kind: 'notify' },
    ],
  };
}

/** The contact allowed to verify payments: the longest-standing active contact. Waiting or blocked contacts never qualify. */
export function verifierFor(contacts, now) {
  return [...contacts]
    .filter((c) => contactStatus(c, now) === 'active')
    .sort((a, b) => a.addedAt - b.addedAt)[0] ?? null;
}

export function reportContact(contacts, id, now, reporter) {
  const target = contacts.find((c) => c.id === id);
  return {
    contacts: contacts.map((c) => (c.id === id ? { ...c, status: 'blocked', acknowledged: true } : c)),
    log: [
      { t: now, actor: reporter, text: `Reported that adding ${target?.name} doesn't look right.`, kind: 'info' },
      { t: now, actor: 'Bank rules engine', text: `${target?.name} removed and blocked. Flagged to the fraud team.`, kind: 'cancel' },
    ],
  };
}

export function acknowledgeContact(contacts, id) {
  return contacts.map((c) => (c.id === id ? { ...c, acknowledged: true } : c));
}
