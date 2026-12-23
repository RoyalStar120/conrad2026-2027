// Guided ~90-second autoplay tour. DOM-free: each step calls store actions or feature hooks,
// so the unit tests can run the whole script.
// at: seconds from start · mode: which section to show · focus: which panel to spotlight
export const TOUR_LENGTH = 90;

export const TOUR = [
  { at: 0, mode: 'demo', focus: null, caption: 'This is Scamdog: a safety layer inside a bank\'s app for older customers. Everything you see is a simulation with fictional people and money.',
    run: ({ actions }) => actions.reset() },
  { at: 6, mode: 'demo', focus: 'rose', caption: 'Meet Rose, 72. She pays her usual $84 electric bill.',
    run: ({ actions }) => actions.selectScenario('1') },
  { at: 9, mode: 'demo', focus: 'rose', caption: 'Normal payment, so Scamdog stays quiet. No extra steps.',
    run: ({ actions }) => actions.sendPayment() },
  { at: 14, mode: 'demo', focus: 'rose', caption: 'Now a scam. A fake "bank fraud department" calls and tells Rose to wire $9,500 to a "safe account."',
    run: ({ actions }) => actions.selectScenario('3') },
  { at: 20, mode: 'demo', focus: 'rose', caption: 'Scamdog sees a new payee, a huge amount, a wire, and an active call. The bank pauses it. Her money hasn\'t moved.',
    run: ({ actions }) => actions.sendPayment() },
  { at: 27, mode: 'demo', focus: 'rose', caption: 'The scammer says "tap Send it anyway." Blocked: Rose can\'t release a high-risk pause alone.',
    run: ({ actions }) => actions.roseEvent('HOLDER_RELEASE') },
  { at: 33, mode: 'demo', focus: 'maya', caption: 'Maya, Rose\'s daughter, gets a notice inside her own bank app and signs in with a one-time code.',
    run: ({ actions }) => { actions.mayaOpen(); } },
  { at: 36, mode: 'demo', focus: 'maya', caption: 'Maya, Rose\'s daughter, gets a notice inside her own bank app and signs in with a one-time code.',
    run: ({ actions, data }) => actions.mayaCode(data.bankRules.demoMfaCode) },
  { at: 39, mode: 'demo', focus: 'maya', caption: 'Before she can answer, she must call Rose on her saved number. Rose hangs up on the scammer to pick up.',
    run: ({ actions }) => actions.mayaCalled(true) },
  { at: 44, mode: 'demo', focus: 'maya', caption: 'Maya taps "No." The bank cancels the payment and alerts its fraud team. The $9,500 stays with Rose.',
    run: ({ actions }) => actions.mayaAnswer('no') },
  { at: 49, mode: 'demo', focus: 'bank', caption: 'The bank console shows every red flag and every rule. Scamdog scores and explains. The bank decides.',
    run: () => {} },
  { at: 55, mode: 'demo', focus: 'rose', caption: 'Pauses can be wrong. Rose\'s real $12,000 roof-repair deposit gets paused too.',
    run: ({ actions }) => { actions.selectScenario('5'); actions.sendPayment(); } },
  { at: 59, mode: 'demo', focus: 'maya', caption: 'Maya confirms it\'s real and the bank releases it. We count every false hold openly.',
    run: ({ actions, data }) => {
      actions.mayaOpen(); actions.mayaCode(data.bankRules.demoMfaCode); actions.mayaCalled(true); actions.mayaAnswer('yes');
      actions.tick(25_000); // 25 simulated minutes for the officer review
      actions.officer('OFFICER_APPROVE');
    } },
  { at: 64, mode: 'demo', focus: 'bank', caption: 'Maya confirms it\'s real and the bank releases it. We count every false hold openly.',
    run: () => {} },
  { at: 67, mode: 'clock', focus: null, caption: 'Why does a pause work? Scammers need speed. They pile on pressure and fake deadlines…',
    run: ({ fx }) => fx.clock?.play() },
  { at: 73, mode: 'clock', focus: null, caption: '…and Scamdog takes the speed away. The fake deadline passes. Nothing happens.',
    run: ({ fx }) => fx.clock?.pause() },
  { at: 79, mode: 'redteam', focus: null, caption: 'We attacked our own design. Most tricks are blocked. Some partly work, and we show those too.',
    run: ({ fx }) => fx.redteam?.runAll() },
  { at: 85, mode: 'redteam', focus: null, caption: 'Scamdog barks before scammers bite your savings. Pause. Verify. Call the family.',
    run: () => {} },
];
