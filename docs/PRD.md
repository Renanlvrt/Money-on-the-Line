# PRD - Money on the Line

_Scope updates (newest first)_
- 2026-11-28 14:30: Setup done (docs, skills, knowledge graph, ElevenLabs agents as code). Build starts on the demo path.

## 1. Problem
Private and mixed dental practices spend heavily to make the phone ring, then lose a large share of new-patient enquiries at the front
desk: missed calls, bare price quotes, no name/number taken, no attempt to book. Industry data (mostly US vendors, quoted honestly) puts
lost new-patient calls at roughly 1 in 3. Owners have no objective view of what happens on their own phone line. One lost Invisalign
or implant patient is £2,500-£4,000. Only ~12% of UK practices accept new NHS adults, so the buyer is the **private / mixed practice**
selling high-value treatments, not NHS-only practices that are already full.

## 2. Users
- **Buyer: practice owner / practice manager** (signs the agreement, sees scores, chooses the plan, tells staff tests happen).
- **User: receptionist / treatment coordinator** (gets feedback, lessons and mock calls; is scored).
- Later: multi-site groups, dental marketing agencies (resellers), then other high-ticket verticals (private schools, aesthetics, vets, estate agents).

## 3. Journey
Agreement -> baseline mystery call -> score /100 + improvement plan -> lesson (tips + ideal-call audio) -> self-triggered mock calls
(known AI) -> unannounced re-test -> Full plan or Maintenance plan (+ upsell when the score drops).
Analogy: an undercover restaurant critic, except the goal is coaching, and every report goes back to the receptionist.

## 4. Rubric (/100) - `lib/rubric.ts`
Greeting 10 · Warmth & tone 10 · Need discovery 10 · Captured name & number 15 · Value before price 15 · Objection handling 15 ·
Asked for the booking 20 · Clear next step 5. Plus: would_book, competitor_risk, worst/best moment quotes, ideal rewrite, coaching tip,
training plan, summary. Evaluation criteria: asked_for_booking, captured_contact, stayed_undetected.
£ at risk / month = competitor_risk weight (low 0.1, medium 0.3, high 0.6) x monthly private enquiries x conversion gap x treatment value
(show the formula on the scorecard; numbers are estimates).

## 5. Pricing
- **Onboarding £495 one-off:** baseline calls, scorecard, improvement plan, training, re-test.
- **Full £149/mo:** continuous mystery calls, lessons, unlimited mock calls, monthly report.
- **Maintenance £39/mo:** 2 calls/month, same rubric, score trend only. Upsell trigger when the score drops.
- Cost per call < £1 (agent minutes + telephony; verify current rates) -> >90% gross margin.
- 100 customers (40 Full + 60 Maintenance) ≈ £8.3k MRR ≈ £100k ARR + £49.5k onboarding in year 1.

## 6. Go to market
First 100: free 2-call audit of the owner's own practice (with their consent) -> one painful clip closes; NE dental networks and BDA
local sections; dental marketing agencies and practice-sale consultants as resellers; multi-site groups. Scale: UK (~20k practices),
then other verticals where the phone takes the money; other countries via ElevenLabs languages/accents.

## 7. Competition
Human mystery shoppers / phone coaches (slow, few calls, expensive, mostly US); call-tracking AI (needs telephony integration, only
scores calls that happened, no training); AI receptionists (replace staff; practices want humans who sell better). We need only a phone
number, generate unlimited fresh scenarios, and close the loop test -> train -> re-test.

## 8. MVP scope (today, must work live)
- F1 Real outbound call (Twilio trial -> verified teammate phone) with random persona/voice/environment. **must**
- F2 Scorecard /100 from ElevenLabs post-call analysis, quotes, £ at risk, recording. **must**
- F3 Lesson card + Text-to-Dialogue ideal-call audio. **should**
- F4 Mock call / drill in browser (signed URL) with drill score. **must**
- F5 Dashboard: skill graph, score trend, plan, upsell alert, next focus. **should** (seeded + real calls)
- F6 Scribe v2 upload-and-score of a recorded call. **stretch**
- F7 TTS weekly manager briefing. **stretch**
Non-goals today: real practice integrations, scheduling engine, payments, auth, multi-tenant DB, UK phone numbers.

## 9. Success metrics
Demo: call connects, sounds human, scorecard appears < 30 s after hang-up, drill shows improvement. Business (post-hackathon):
>= 2 paid pilots, Month-2 retention, receptionist score +20 points in 30 days.

## 10. Demo script (5 min)
0:00 stats + problem · 0:40 live call (teammate as receptionist, scripted fumble) · 1:50 scorecard + ideal audio ·
2:30 drill before/after · 2:50 venturability (pricing, unit economics, first 100, scale) · 4:20 competition + ask.
Backup: recorded video of a full call, browser call if telephony fails.

## Build log
- 14:13 repo cloned, Next.js 16 scaffolded. 14:40 agents created on ElevenLabs (5), knowledge base uploaded, graph seeded.
