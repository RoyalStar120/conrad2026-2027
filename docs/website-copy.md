# Scamdog: one-page website copy

*Section by section, top to bottom. Text in [brackets] is a note for the team, not page copy.*

---

## Hero

**Scamdog barks before scammers bite your savings.**

A safety layer designed for integration into your bank's app. When a payment looks risky, the bank pauses it and calls in the family.

**Pause. Verify. Call the family.**

[Button] **Watch the 90-second tour** [links to the prototype with `?tour`]
[Button] **Try to scam Rose** [links to `#redteam`]

*Student prototype for the Conrad Challenge. Simulation only: fictional people and money, not connected to any bank.*

---

## The problem

Scam calls work by rushing people. A caller pretends to be your bank, the government, or a grandchild in trouble, and says you must move money **right now**. Once a wire or crypto payment goes, it's very hard to get back.

[Add one sourced statistic here, for example from the FBI IC3 Elder Fraud Report or FTC Consumer Sentinel data, with the year and a link. Don't publish without a source.]

Older adults are often targeted. Banks already have warnings and fraud teams, but a warning screen is easy to tap past when someone on the phone is telling you what to do.

---

## How Scamdog works

**1. Score.** When you send money, Scamdog compares it with your past payments and checks for warning signs: a new payee, an amount much bigger than you usually pay (overall, or to that payee), the same payment twice, several new payees in one day, a hard-to-undo payment type (wire, crypto, gift cards), whether you're on a phone call (a yes/no signal you opt into), and payments to one place that keep growing or get split up. It explains every red flag in plain words.

**2. Pause.** Everyday payments go straight through. Medium-risk payments get one quick question. High-risk payments are **paused by your bank**, and your money stays in your account.

**3. Call the family.** Your trusted contact, like a daughter or son, gets a notice inside their own bank app. They must call you on your saved number before they can answer "Is this payment real?"

**4. The bank decides.** Your contact's answer goes to the bank's rules. The bank releases or cancels the payment. Every pause has a time limit.

---

## Why a pause works

**Scammers need speed. Scamdog takes it away.**

A fake deadline only works if you beat it. A pause gives you time to hang up, and gives someone who loves you time to call.

[Link] See the urgency clock → `#clock`

---

## Built to be honest

- **It never listens to your calls.** The only call information is a yes/no signal you choose to share.
- **It never holds or moves your money.** Your bank does, under its own rules.
- **You can't be pushed into releasing a big pause yourself.** A scammer on the phone could tell you exactly what to tap, so your tap alone isn't enough.
- **New trusted contacts must wait 72 hours,** and your existing contacts are told right away.
- **It stores risk signals and payment details only,** not account numbers or balances.
- **It makes mistakes, and we show them.** Real payments sometimes get paused. Our demo counts every false hold and how long it took to fix.

---

## Try it yourself

- **Watch the 90-second tour.** Rose, Maya and the bank, step by step.
- **Try to scam Rose.** Play the scammer and see which tricks fail, which partly work, and why.
- **Friction tuner.** Slide the risk line on 200 made-up payments and see the trade-off between catching scams and delaying real payments.

*All numbers in the prototype are SIMULATED.*

---

## Is Scamdog an app?

No. Scamdog is a feature a bank builds **into the app its customers already use**. Rose never installs anything. Maya checks from her own bank app. Only a bank can see a payment before it leaves and pause it, so Scamdog has to live inside the bank.

---

## What already exists, and what's new

We didn't invent fighting elder fraud. Banks show warning screens, fraud tools study behavior, family alert services (like Carefull and EverSafe) send alerts, and some state laws let banks hold suspicious payments.

Scamdog combines a few of these ideas in one flow. A score that explains itself. Friction that fits the risk. A trusted contact who verifies inside the bank's app. And the bank's rules making the final call, with a time limit.

---

## What's next

*Concepts, not built yet:*
- **A shared scam network across banks.** Share risk signals about scam accounts, not customer data.
- **Reaching many banks at once** by offering Scamdog through the digital banking platforms that small banks and credit unions use.
- **A real pilot** to measure true false-hold rates and response times.

Open questions we're working on: which state laws allow which holds (needs legal review), what to do for customers with no trusted contact, and how to protect against a trusted contact who is the abuser.

---

## FAQ

**Does Scamdog listen to my phone calls?** No. If you opt in, your bank app only knows "on a call: yes or no."

**Can my trusted contact take my money?** No. They can only answer "Is this payment real?" Their answer goes to the bank's rules, and they never see your balance.

**What if the pause is wrong?** Your contact confirms it, the bank releases it, and the demo shows how long that took.

**What if I don't have anyone to call?** That's an open question. One option is for the bank to call you directly.

**Is this real?** It's a working prototype that simulates a bank with fictional people and money.

---

## Footer

Scamdog · Conrad Challenge, Cyber-Technology & Security · [Team names, school]
*Simulation only. Not affiliated with any bank. Not legal or financial advice.*
Safety tips based on FTC consumer advice: consumer.ftc.gov
