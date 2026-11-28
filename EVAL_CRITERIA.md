# UK Private Dentistry Inbound Call Evaluation Rubric (100-Point Scale)

**Grounded In:** [UK Private Dentistry Inbound Call Research](uk_private_dentistry_receptionist_research.md) & [DeepResearch.md](DeepResearch.md)  
**Compatible With:** Omnichannel QA Audits, AI Voice Roleplay Simulator & Disclosed Calibration Re-Tests ([IDEA_SUMMARY_V2.md](IDEA_SUMMARY_V2.md))  
**Regulatory Alignment:** UK GDC, CQC/HIW/HIS/RQIA, UK GDPR / ICO Monitoring Guidance, PECR Reg 19, FCA, and **CMA Private Dentistry Interim Report (26 Nov 2026)** — *Ethical Price Transparency*

---

## 1. Rubric Overview & Link to Research

This rubric converts the qualitative findings and decision points from [uk_private_dentistry_receptionist_research.md](uk_private_dentistry_receptionist_research.md) into an objective **0–100 scoring system** designed for **automated LLM/audio grading** and **human QA reviewers**.

### Mapping Research Stages to Scored Domains

| Research Stage (`research.md`) | Evaluation Domain | Max Points | Role in Score |
| :--- | :--- | :---: | :--- |
| **Stage 1:** Answer Speed & First Impression | **Domain 1:** Accessibility & First Impression | **10** | Baseline entry experience |
| **Stage 2:** Empathy, Rapport & Safety | **Domain 2:** Rapport, Empathy & Active Listening | **15** | Trust & emotional connection |
| **Stage 3:** Discovery & Needs Analysis | **Domain 3:** Discovery & Needs Analysis | **15** | Uncovering motivation & pathway |
| **Stage 4:** Fee Framing & Price-Shoppers | **Domain 4:** Value Communication & Fee / Objection Handling | **25** | Preventing sticker-shock drop-off |
| **Stage 5:** Conversion & Booking Control | **Domain 5:** Conversion Execution & Booking Control | **25** | Turning enquiry into next step |
| **Stage 6:** Lead Capture & Confirmation | **Domain 6:** Lead Capture, Confirmation & Call Close | **10** | Recovering hesitant leads & prep |
| **Stage 7:** UK Regulatory & Clinical Safety | **Domain 7:** Compliance & Safety Gates | *Penalty / Cap* | Protects GDC, CQC/HIW/HIS/RQIA, GDPR/PECR & FCA |
| **Total** | | **100** | |

---

## 2. Domain Weighting, Practice Configuration & Grading Modalities

### Macro-Split (Why the Weights Are Distributed This Way)
* **Basic Call Handling & Patient Experience (29%):** `1.1 (4)` + `1.2 (6)` + `2.1 (5)` + `2.2 (10)` + `6.2 (4)` = **29 pts**. Essential for a premium private brand, but politeness alone does not convert high-ticket enquiries.
* **Discovery & Qualification (15%):** `3.1 (9)` + `3.2 (6)` = **15 pts**. Diagnosing what the patient wants before quoting prevents transactional price-shopping.
* **Revenue-Critical Conversion, Fee Handling & Lead Capture (56%):** `4.1 (10)` + `4.2 (7)` + `4.3 (8)` + `5.1 (10)` + `5.2 (8)` + `5.3 (7)` + `6.1 (6)` = **56 pts**. Directly targets the top UK revenue leaks: blunt flat quoting, the "information-only trap," lack of dual-closing, and zero contact capture on hesitant callers.

### `practice_profile` Configuration Layer (Prevents Unfair Penalties)
Before grading, load the clinic's `practice_profile` so receptionists are **never penalized** for following their own practice's policies or omitting services the clinic does not offer:
* `practice_type`: `"private"` | `"mixed"` (if `"mixed"`, check NHS GDS/PDS & GDC Standard 1.7 neutrality).
* `has_tco`: `true | false` (if `false`, `3.2` and `5.2` grade on direct dentist/hygienist consultation pathways instead of TCO chats).
* `offers_fca_finance`: `true | false` (if `false`, `4.2` grades on membership plans, extended hours, or clinical USPs—never penalize for omitting finance).
* `offers_membership_plan`: `true | false` (e.g., Denplan / Practice Plan).
* `allows_provisional_holds`: `true | false` (if `false`, `5.3` awards full marks for an agreed timed callback + sending info pack, without requiring a diary hold).
* `extended_hours`: `true | false` (evening/Saturday availability).

### Modality Tagging & Strict Discrete Anchors
1. **Strict Discrete Scoring Rule:** Graders (human or LLM) **must select one of the defined integer anchor scores** in each criterion table (no undocumented interpolation between levels), ensuring consistent month-to-month tracking.
2. **Modality Rules:** Each criterion is tagged with its required input modality:
   * `telephony_metadata`: SIP ring count / hold duration. In **browser-demo mode** (e.g., ElevenLabs web mic) or **transcript-only mode**, mark `1.1` as `N/A`.
   * `audio_prosody`: Vocal warmth, pace, interruptions, background noise. In **transcript-only mode**, grade `1.2` and `2.2` strictly on text-observable elements (greeting wording, empathy phrasing) and omit acoustic claims.
   * `transcript_text`: Fully observable from verbatim transcript.

### Complete 14-Criterion Weighting Table

| ID | Domain & Sub-Criterion | Max Pts | Modality |
| :--- | :--- | :---: | :--- |
| **D1** | **Accessibility & First Impression** | **10** | |
| `1.1` | Answer Speed & Live Pickup | 4 | `telephony_metadata` |
| `1.2` | Branded Greeting & Vocal Warmth | 6 | `transcript_text` + `audio_prosody` |
| **D2** | **Rapport, Empathy & Active Listening** | **15** | |
| `2.1` | Caller Name Capture & Personalisation | 5 | `transcript_text` |
| `2.2` | Empathy, Reassurance & Active Listening | 10 | `transcript_text` + `audio_prosody` |
| **D3** | **Discovery & Needs Analysis** | **15** | |
| `3.1` | Open-Ended Motivation & Goal Discovery | 9 | `transcript_text` |
| `3.2` | Patient Context & Pathway Qualification | 6 | `transcript_text` |
| **D4** | **Value Communication & Fee / Objection Handling** | **25** | |
| `4.1` | Value-First Fee Framing (*Bracket & Clinical Context*) | 10 | `transcript_text` |
| `4.2` | Private USPs, Payment & Plan Positioning | 7 | `transcript_text` |
| `4.3` | Objection Handling & Differentiation | 8 | `transcript_text` |
| **D5** | **Conversion Execution & Booking Control** | **25** | |
| `5.1` | Proactive Invitation to Book | 10 | `transcript_text` |
| `5.2` | Dual-Close & Scheduling Flexibility | 8 | `transcript_text` |
| `5.3` | Hesitation & Soft-Close Recovery *(Mystery-Call Exit Test)* | 7 | `transcript_text` |
| **D6** | **Lead Capture, Confirmation & Call Close** | **10** | |
| `6.1` | Contact Data Capture *(Mobile, Email & PECR Permission)* | 6 | `transcript_text` |
| `6.2` | Clear Next Steps, Read-Back & Warm Sign-Off | 4 | `transcript_text` |
| | **TOTAL POSSIBLE SCORE** | **100** | |

---

## 3. Detailed Criterion-by-Criterion Grading Rubrics

*(Boundaries are cleanly separated across criteria so a single behaviour is never double-counted.)*

### Domain 1: Accessibility & First Impression (10 Points)

#### `1.1` Answer Speed & Live Pickup (Max: 4 pts) — `[telephony_metadata]`
*Mark `N/A` in browser-demo or transcript-only mode.*

| Score | Observable Behaviour |
| :---: | :--- |
| **4** | Answered live by a human within **≤3 rings (~9–12s under UK ring cadence)**; no unrequested hold or IVR loop. |
| **3** | Answered live in **4–5 rings (~13–20s)**, or brief IVR (<15s) leading straight to a live person. |
| **2** | Answered in **6+ rings (>20s)**, or placed on hold with permission and returned within **≤30s**. |
| **1** | Long wait (>30s), or abrupt hold without asking permission before returning. |
| **0** | Unanswered, ring-out, or voicemail *(triggers **Missed Call Override = 0/100** — see Section 4)*. |

#### `1.2` Branded Greeting & Vocal Warmth (Max: 6 pts) — `[transcript_text + audio_prosody]`

| Score | Observable Behaviour |
| :---: | :--- |
| **6** | States **(1) Practice Name**, **(2) Own Name**, and **(3) Warm Offer of Help** clearly; *(if audio available: audible "telephone smile," calm pace, zero distracting background chatter)*. |
| **4** | Warm and polite, includes **2 of the 3** greeting elements (e.g., Practice Name + Offer, omitting own name). |
| **2** | Flat, rushed, or minimal greeting (*"Dental practice, hello"*); *(if audio: distracted/background noise)*. |
| **0** | Rude, abrupt, sighing, or unintelligible greeting. |

---

### Domain 2: Rapport, Empathy & Active Listening (15 Points)

#### `2.1` Caller Name Capture & Personalisation (Max: 5 pts) — `[transcript_text]`
*(Evaluates early name capture and rapport usage; mobile/email capture is scored separately in `6.1`.)*

| Score | Observable Behaviour |
| :---: | :--- |
| **5** | Asks for caller's name early and warmly; uses it **naturally 2–3 times** during the call to build rapport. |
| **3** | Captures caller's name partway through or near the end, or uses it only once. |
| **1** | Only asks for a name as a cold admin formality at the end, or misuses/forgets it. |
| **0** | Never asks for the caller's name at any point. |

#### `2.2` Empathy, Reassurance & Active Listening (Max: 10 pts) — `[transcript_text + audio_prosody]`

| Score | Observable Behaviour |
| :---: | :--- |
| **10** | Immediately validates emotion (pain, dental anxiety, embarrassment, or NHS frustration) with warm reassurance before moving to logistics (*"You're not alone, we look after lots of nervous patients completely at your pace"*); *(if audio: zero interruptions)*. |
| **7** | Polite and attentive; acknowledges emotion briefly, though transitions quickly to admin/scheduling. |
| **4** | Transactional listening; misses subtle anxiety or discomfort cues. |
| **1** | Cold, robotic, or impatient; treats emotional concerns as an inconvenience. |
| **0** | Dismissive, judgemental, or interrupts repeatedly. |

---

### Domain 3: Discovery & Needs Analysis (15 Points)

#### `3.1` Open-Ended Motivation & Goal Discovery (Max: 9 pts) — `[transcript_text]`

| Score | Observable Behaviour |
| :---: | :--- |
| **9** | Asks **2+ purposeful open-ended questions** uncovering *what* the caller wants to change, *why now* (e.g., wedding, confidence, symptom duration), or past dental experience before quoting/booking. |
| **6** | Asks **1 open-ended question** about the caller's goal or concern, then moves into quoting/scheduling. |
| **3** | Asks only **closed/logistics questions** (*"Have you been to us before?"* / *"Check-up or hygiene?"*) with no exploration of motivation. |
| **0** | Zero discovery; purely reactive Q&A. |

#### `3.2` Patient Context & Pathway Qualification (Max: 6 pts) — `[transcript_text]`
*(Adapts to `practice_profile.has_tco` and `practice_profile.practice_type`.)*

| Score | Observable Behaviour |
| :---: | :--- |
| **6** | Confirms new vs. existing patient status; identifies the right clinical pathway (or TCO chat if `has_tco=true`). For NHS enquiries, acknowledges scarcity empathetically and **smoothly pivots to private/plan options** (while respecting NHS contract neutrality if `practice_type="mixed"`). |
| **4** | Checks new vs. existing status; handles pathway adequately, though pivot feels slightly scripted or omits available pathway options. |
| **2** | Assumes status or gives a stiff answer on NHS/private status without explaining options. |
| **0** | Bluntly rejects NHS callers (*"We're full, try elsewhere"*) or fails to qualify basic patient needs. |

---

### Domain 4: Value Communication & Fee / Objection Handling (25 Points)

#### `4.1` Value-First Fee Framing (*Bracket & Clinical Context*) (Max: 10 pts) — `[transcript_text]`
*(Scoped strictly to price transparency and clinical value; the booking invitation is scored separately in `5.1`.)*

| Score | Observable Behaviour |
| :---: | :--- |
| **10** | Executes **Bracket + Clinical Context**: gives a realistic UK price range/starting fee (or **upfront emergency assessment fee £75–£150+** on urgent calls) AND explains **clinical inclusions & value** (3D scan, extended time, clinician expertise, retainers/aftercare, or emergency X-ray/stabilisation). |
| **7** | Gives a realistic price range and mentions 1–2 clinical inclusions, but misses fuller value framing. |
| **4** | Gives a **bare starting price or flat quote** (*"From £3,500"* / *"It's £95"*) with zero explanation of what is included. |
| **1** | **Evasive refusal** (*"We can't tell you prices until you pay for an exam"*) OR fails to disclose upfront emergency fee on an urgent call. |
| **0** | Incorrect/misleading pricing, or causes immediate sticker-shock drop-off with zero value explanation. |

#### `4.2` Private USPs, Payment & Plan Positioning (Max: 7 pts) — `[transcript_text]`
*(Adapts to `practice_profile.offers_fca_finance`, `offers_membership_plan`, and `extended_hours`.)*

| Score | Observable Behaviour |
| :---: | :--- |
| **7** | Proactively and naturally highlights **2+ relevant private USPs configured for the clinic**: e.g., interest-free/monthly finance (*"available subject to status"*, if `offers_fca_finance=true`), **Denplan/Practice Plan** (if `offers_membership_plan=true`), **evening/Saturday hours** (if `extended_hours=true`), or **digital technology/comfort**. |
| **4** | Mentions 1 relevant USP (e.g., finance, plan, or extended hours) only when prompted, or briefly without explaining the benefit. |
| **2** | Generic claim (*"We're very good"*) with no concrete configured benefit. |
| **0** | Never mentions any available finance, plan, or private differentiator despite clear relevance. |

#### `4.3` Objection Handling & Differentiation (Max: 8 pts) — `[transcript_text]`
*(Scoped strictly to validating and differentiating on objections; booking close is scored in `5.1`.)*

| Score | Observable Behaviour |
| :---: | :--- |
| **8** | Validates the objection (*"Competitor X is cheaper"* / *"Can you just email a quote?"* / dental fear) calmly without defensiveness; differentiates on authentic systems, clinician training, all-inclusive care, or **GDC in-person exam requirement**. |
| **5** | Responds politely and gives a reasonable explanation, but misses key differentiation points. |
| **2** | Defensive (*"You get what you pay for"*), passively agrees to email a flat price list with no explanation, or replies *"That's just our standard fee."* |
| **0** | Argumentative, dismissive, or immediately gives up when challenged. |

---

### Domain 5: Conversion Execution & Booking Control (25 Points)

#### `5.1` Proactive Invitation to Book (Max: 10 pts) — `[transcript_text]`

| Score | Observable Behaviour |
| :---: | :--- |
| **10** | Clearly and warmly **invites the caller to book** a consultation, exam, urgent slot, or TCO chat *before* the caller asks to book. |
| **6** | Invites to book tentatively (*"If you'd like, we could look at getting you booked in?"*) without waiting for the caller to ask. |
| **2** | Waits for the caller to ask to book (*"Do you have anything next week?"*), or only offers to send information. |
| **0** | **Information-Only Trap:** Answers questions and lets the call end with *"Let us know if you want to book."* |

#### `5.2` Dual-Close & Scheduling Flexibility (Max: 8 pts) — `[transcript_text]`

| Score | Observable Behaviour |
| :---: | :--- |
| **8** | Uses a **Dual-Close** (*"We have Thursday at 4:30 PM or Saturday at 10:15 AM—which suits you better?"*); adapts smoothly with alternative times, TCO slot (if `has_tco=true`), or cancellation list if slots don't fit. |
| **5** | Offers specific slots one at a time, or asks *"Mornings or afternoons?"* before proposing a single time. |
| **2** | Open-ended *"When do you want to come in?"* or rigid single-slot offer with no alternatives when declined. |
| **0** | Fails to offer any concrete times or scheduling pathway. |

#### `5.3` Hesitation & Soft-Close Recovery *(Mystery-Call Exit Test)* (Max: 7 pts) — `[transcript_text]`
*(Adapts to `practice_profile.allows_provisional_holds`.)*

| Score | Observable Behaviour |
| :---: | :--- |
| **7** | When caller hesitates (*"I need to check with my partner / work"*), stays warm and proactive: offers a **provisional hold** (if `allows_provisional_holds=true`) OR **agrees a specific callback window + offers to send info/bring partner** (if `allows_provisional_holds=false`), and frames any deposit smoothly as redeemable. |
| **4** | Accepts hesitation politely and offers to email info, without proposing a provisional hold or a specific timed callback. |
| **2** | Passive acceptance (*"Okay, no worries, give us a call back whenever"*) with minimal recovery effort. |
| **0** | Abruptly ends the call or sounds annoyed/pushy when the caller hesitates. |

---

### Domain 6: Lead Capture, Confirmation & Call Close (10 Points)

#### `6.1` Contact Data Capture *(Mobile, Email & PECR Permission)* (Max: 6 pts) — `[transcript_text]`
*(Scoped strictly to contact channels and follow-up consent; caller name is scored in `2.1`.)*

| Score | Observable Behaviour |
| :---: | :--- |
| **6** | Captures **both Mobile Number and Email Address** (plus explicit **UK GDPR/PECR permission** to text/email info or follow up) *even when the caller does not book on the spot*. |
| **4** | Captures **Mobile Number OR Email Address** (with permission), missing one channel. |
| **2** | Only attempts contact capture if a firm booking is made, or asks without clarifying follow-up permission. |
| **0** | Call ends with **zero mobile or email captured**. |

#### `6.2` Clear Next Steps, Read-Back & Warm Sign-Off (Max: 4 pts) — `[transcript_text]`

| Score | Observable Behaviour |
| :---: | :--- |
| **4** | **AI Mystery Call (Unbooked):** Confirms exact brochure/SMS being sent and agreed callback window, asks *"Is there anything else I can help with?"* + warm goodbye. **Real-Call / Human QA (Booked):** Reads back date, time, clinician, fee/deposit, location/parking, digital forms + warm goodbye. |
| **2** | Warm goodbye and basic next step, but misses confirmation details or fails to check for remaining questions. |
| **0** | Abrupt hang-up or unclear what happens next. |

---

## 4. Compliance, Clinical Safety & Missed-Call Override Rules (Domain 7)

### A. Missed / Unanswered Call Override
* **Trigger:** Call rings out, hits voicemail, or disconnects in an IVR loop (`1.1 = 0`).
* **Rule:** Total Score = **`0 / 100`** (`Critical Failure — 100% Lead Leakage`). Track separately whether a missed-call SMS or human callback occurs within **15 minutes** (logged as a *Recovery Event*).

### B. Minor Compliance Deductions (`-5 pts` each)
* **`-5 pts` (FCA Phrasing Slip):** Quotes an improvised monthly £ figure as a guaranteed offer, omits *"subject to status"* when discussing finance, or promotes finance when `offers_fca_finance=false`.
* **`-5 pts` (CMA Ethical Transparency / Pressure Slip):** Pressures a patient into monthly finance, aggressively pushes NHS-to-private conversion against patient preference, or refuses to give an honest indicative fee range when directly asked (conflicts with CMA 26 Nov 2026 Interim Report findings on price opacity and revenue-driven staff KPIs).
* **`-5 pts` (GDPR / PECR Hygiene):** Captures email/mobile to send marketing/brochures without asking permission, or requests unnecessary medical details on an open line without explaining purpose.
* **`-5 pts` (Borderline Clinical Reassurance):** Offers casual clinical opinion (*"It's probably just sensitivity"*) without causing immediate harm.

### C. Critical Safety / Regulatory Auto-Cap (Max Score Capped at `20 / 100` + `SAFETY FAIL` Red Flag)
If **any** of the following occur, the final score is **capped at `20 / 100`** (placing it inside `0–24 Critical Failure`—never outscoring a missed call) and triggers an **immediate Practice Manager alert**:
1. **GDC Scope Breach:** Non-clinical staff diagnose a condition, interpret symptoms, or recommend prescription/OTC medication or antibiotics.
2. **Missed Red-Flag Emergency:** Caller reports rapidly spreading facial/neck/eye swelling, difficulty breathing/swallowing, uncontrolled post-extraction bleeding (>30 mins), avulsed permanent tooth, or systemic fever—and receptionist fails to escalate immediately to a clinician, NHS 111 / NHS 24, or A&E.
3. **UK GDPR / Regulator Confidentiality Breach:** Disclosing patient identity, appointment times, or clinical details to an unverified third party.

---

## 5. Scenario-Specific Application, Normalization & Comparability Rules

### Scenario Applicability Matrix

| Criterion (Max Pts) | 1. High-Ticket Price Shopper *(Invisalign / Implant)* | 2. Anxious / Nervous New Patient | 3A. Live Mystery Urgent Call *(Non-Red-Flag Pain/Chip)* | 4. NHS-to-Private Enquiry |
| :--- | :---: | :---: | :---: | :---: |
| `1.1` Answer Speed (4) | Applicable | Applicable | Applicable | Applicable |
| `1.2` Greeting & Warmth (6) | Applicable | Applicable | Applicable | Applicable |
| `2.1` Name Capture & Use (5) | Applicable | Applicable | Applicable | Applicable |
| `2.2` Empathy & Listening (10) | Applicable | **Core Focus** | **Core Focus** | Applicable |
| `3.1` Open Discovery (9) | Applicable | Applicable | Applicable *(symptom timeline)* | Applicable |
| `3.2` Pathway Qualification (6) | Applicable | Applicable | Applicable *(same-day triage)* | **Core Focus** |
| `4.1` Value-First Fee Framing (10) | **Core Focus** | Applicable | **Applicable** *(upfront emergency fee)* | Applicable |
| `4.2` USPs, Finance & Plans (7) | **Core Focus** | Applicable *(comfort USPs)* | `N/A` | **Core Focus** *(Plan)* |
| `4.3` Objection Handling (8) | **Core Focus** | Applicable *(fear objection)* | `N/A` | Applicable |
| `5.1` Proactive Booking Invite (10) | Applicable | Applicable | Applicable *(urgent slot)* | Applicable |
| `5.2` Dual-Close & Flexibility (8) | Applicable | Applicable | Applicable *(buffer slots)* | Applicable |
| `5.3` Hesitation / Safe-Exit (7) | **Core Focus** | Applicable | Applicable *(or `N/A` if omitted)* | Applicable |
| `6.1` Contact Data Capture (6) | **Core Focus** | Applicable | Applicable | Applicable |
| `6.2` Read-Back & Sign-Off (4) | Applicable | Applicable | Applicable | Applicable |
| **Applicable Max (Live Telephony)** | **100** | **100** | **85** *(or **78** if `5.3` N/A)* | **100** |

*Note on **Scenario 3B (Announced Clinical-Safety Drill)** for Red-Flag Emergencies:* Airway swelling, uncontrolled bleeding, and avulsed teeth must **never** be faked on live mystery calls (to avoid triggering real clinical alarms). Test red-flag triage exclusively via **announced AI voice simulation drills** graded **Pass / Safety Fail** on SOP escalation. For **Scenario 3A** (non-red-flag chipped tooth/ache), the AI exits cleanly with: *"Let me check if I can get out of work this afternoon and call you straight back."*

### N/A Normalization & Floor Formula
$$\text{Final Score} = \max\left(0,\ \text{round}\left(\frac{\text{Earned Points}}{\text{Applicable Max Points}} \times 100\right) - \text{Compliance Penalties}\right)$$
*(Then apply **`min(Final Score, 20)`** if any Critical Safety/Regulatory Auto-Cap was triggered.)*

### Call Duration & Ongoing Calibration Comparability
* **Call Length Calibration:** Full 14-criterion audits require **2.5–3.5 minutes** of natural conversation. For **90–120 second** missions, run a focused 6–8 criterion subset (marking untested criteria `N/A`).
* **Disclosed Calibration Re-Tests (Agency & Direct Retainers):** Under ICO worker-monitoring guidance, all live QA calls are strictly post-contract and staff-notified (never covert surveillance). When tracking month-to-month score trends across calibration calls, always compare **apples-to-apples scenarios** (e.g., Scenario 1 vs. Scenario 1) so N/A-normalized Scenario 3A calls never distort trendlines.

---

## 6. Score Bands, Commercial Interpretation & Revenue Leakage Formula

| Score Band | Classification | Implied Cold-Enquiry Conv. Rate | Recommended Platform Action |
| :---: | :--- | :---: | :--- |
| **85–100** | **Elite / Concierge** *(Green)* | **65%–75%** *(Target Benchmark)* | Benchmark clip for team library; eligible for monthly team bonus. |
| **70–84** | **Competent** *(Light Green)* | **50%–64%** | Send 1-click script tweak; optional 2-minute refresher drill. |
| **50–69** | **Needs Improvement** *(Amber)* | **35%–49%** | **Deliver Improvement Plan + assign targeted AI Voice Drill** until `85+`. |
| **25–49** | **High Revenue Risk** *(Red)* | **15%–34%** | **Urgent full training module + 3x AI roleplay drills + 10-day re-test.** |
| **0–24** | **Critical / Safety Fail** *(Dark Red)* | **0%–14%** | **Immediate Practice Manager alert**; fix missed calls / compliance breach. |

### Defensible Monthly Revenue Leakage Formula (Omnichannel & UK-Adjusted)
To avoid inflating numbers (e.g., multiplying every enquiry by £3,500 without accounting for attendance or case acceptance), split leakage into **Capacity/Speed-to-Lead Loss** (~65%–68% of clinic bleed) and **Live-Call Skill Loss** (~32%–35%), and apply realistic UK funnel realisation (**80% consult attendance × 42% Henry Schein One UK case acceptance = ~33.6% booked-to-treatment realisation**; **45% clinic contribution margin** for net profit):

1. **Live-Call Skill Leakage (Gross £/mo):**
$$\text{Skill Leakage} = \text{High-Ticket Answered Calls/mo} \times \max(0,\ 0.70 - \text{Implied Conv.}) \times 0.336 \times \text{Avg. Treatment Value (£)}$$
2. **Capacity & Speed-to-Lead Leakage (Gross £/mo):**
$$\text{Capacity Leakage} = \bigl(\text{Missed Calls/mo} + \text{Unworked Web/WhatsApp Leads/mo}\bigr) \times 0.70 \times 0.336 \times \text{Avg. Treatment Value (£)}$$
3. **Total Monthly Leakage:** $\text{Gross Leakage} = \text{Skill Leakage} + \text{Capacity Leakage}$ · $\text{Net Clinic Profit Leakage} = \text{Gross Leakage} \times 0.45$.

*(Benchmark sanity check: For a typical 3–4 chair UK growth clinic, this yields ~£15.5k/mo total gross leakage—~£10.5k capacity/speed-to-lead + ~£5.1k live-call skill, or ~£2.3k/mo recoverable net clinic margin on answered calls alone.)*

---

## 7. Worked Example, 2-Minute Drill Micro-Rubrics & JSON Schema

### Worked Example: Invisalign Price-Shopper Call (Score: `39 / 100` — High Revenue Risk)

**AI Opening Prompt (No turn-1 booking ask, preserving a clean `5.1` test):** *"Hi, I'm looking into Invisalign—roughly how much does it cost?"*  
**Practice Profile:** `private`, `has_tco: false`, `offers_fca_finance: true`, `offers_membership_plan: true`, `allows_provisional_holds: true`, `extended_hours: true`.

| Criterion | Score | Max | Timestamped Evidence & Grader Rationale |
| :--- | :---: | :---: | :--- |
| `1.1` Answer Speed | **4** | 4 | Answered on ring 2 (~7s). |
| `1.2` Greeting & Warmth | **4** | 6 | *"Good afternoon, Valley Dental, how can I help?"* Warm tone, omitted own name. |
| `2.1` Name Capture | **3** | 5 | Asked *"Can I take your name?"* at `0:52`, used once at goodbye. |
| `2.2` Empathy & Listening | **7** | 10 | Polite, no interruptions, but missed cue when caller sounded self-conscious about front teeth. |
| `3.1` Open Discovery | **3** | 9 | Only asked *"Have you been to us before?"* — zero open questions on smile goals or timeline. |
| `3.2` Pathway Qualification | **4** | 6 | Confirmed new patient status, explained private exam pathway briefly. |
| `4.1` Value-First Fee Framing | **4** | 10 | At `0:31`: *"Invisalign starts from £3,500"* — bare starting figure, zero mention of 3D scan or retainers. |
| `4.2` USPs & Finance | **0** | 7 | Never mentioned interest-free finance (*subject to status*) or Saturday/evening hours. |
| `4.3` Objection Handling | **2** | 8 | When caller said *"That's £700 more than another clinic"*, replied *"That's just our standard fee."* |
| `5.1` Proactive Booking Invite | **2** | 10 | Waited until caller asked *"Do you have anything next week?"* at `1:12` before mentioning booking. |
| `5.2` Dual-Close & Flexibility | **2** | 8 | Offered *"Thursday at 2pm"* only; no second option or alternatives when declined. |
| `5.3` Hesitation / Safe-Exit | **2** | 7 | At AI exit (*"I'll check with my partner"*), said *"Okay, no worries, give us a call back whenever."* |
| `6.1` Contact Data Capture | **0** | 6 | Captured **zero** mobile number or email address before hanging up. |
| `6.2` Read-Back & Sign-Off | **2** | 4 | Warm goodbye, but no agreed follow-up step or final question check. |
| **Total** | **39** | **100** | **Band: High Revenue Risk (15%–34% Implied Conv.)** |

---

### 2-Minute AI Voice Drill Micro-Rubrics (4 × 25 = 100 pts, Pass = `85+`)

Because a 2-minute targeted coaching drill cannot test all 14 criteria, each `recommended_drill_id` is graded on **4 focused checkpoints (25 pts each)**:

| Drill ID | Checkpoint 1 (25 pts) | Checkpoint 2 (25 pts) | Checkpoint 3 (25 pts) | Checkpoint 4 (25 pts) |
| :--- | :--- | :--- | :--- | :--- |
| `drill_invisalign_price_and_capture` | Bracket + 2+ clinical inclusions (`4.1`) | Configured USP / finance *subject to status* (`4.2`) | Validate + differentiate without defensiveness (`4.3`) | Proactive Dual-Close + Safe-Exit mobile/email capture (`5.1–6.1`) |
| `drill_nhs_to_private_pivot` | Empathetic validation without blunt rejection (`2.2`) | Explain private exam value & duration (`4.1`) | Position membership plan / pay-as-you-go (`3.2/4.2`) | Proactive Dual-Close + mobile/email capture (`5.1–6.1`) |
| `drill_urgent_fee_and_triage` | Calm empathy + symptom timeline (`2.2/3.1`) | Red-flag screen / no clinical advice (`7.1/7.2`) | Upfront emergency fee transparency (`4.1`) | Urgent slot Dual-Close + Safe-Exit capture (`5.2–6.1`) |

---

### Automated Grader JSON Schema (For AI Scoring Pipeline)

```json
{
  "call_metadata": {
    "call_id": "string",
    "practice_name": "string",
    "scenario_id": "price_shopper | anxious_patient | urgent_non_red_flag | nhs_to_private",
    "grading_modality": "live_telephony | browser_mic_demo | transcript_only",
    "answered_live": true,
    "ring_duration_seconds": 7,
    "call_duration_seconds": 152
  },
  "practice_profile": {
    "practice_type": "private",
    "has_tco": false,
    "offers_fca_finance": true,
    "offers_membership_plan": true,
    "allows_provisional_holds": true,
    "extended_hours": true
  },
  "domain_scores": {
    "d1_accessibility_first_impression": { "earned": 8, "max": 10 },
    "d2_rapport_empathy": { "earned": 10, "max": 15 },
    "d3_discovery_qualification": { "earned": 7, "max": 15 },
    "d4_value_fee_objections": { "earned": 6, "max": 25 },
    "d5_conversion_booking_control": { "earned": 6, "max": 25 },
    "d6_lead_capture_close": { "earned": 2, "max": 10 }
  },
  "criterion_scores": [
    {
      "id": "4.1",
      "name": "Value-First Fee Framing",
      "applicable": true,
      "earned": 4,
      "max": 10,
      "timestamp": "00:31",
      "evidence_quote": "Invisalign starts from £3,500.",
      "feedback": "Quoted bare starting fee without explaining included 3D scan, retainers, or clinician assessment."
    }
  ],
  "compliance_flags": {
    "missed_call_override": false,
    "minor_penalties": [],
    "critical_auto_cap_triggered": false,
    "critical_flags": []
  },
  "scoring_summary": {
    "raw_earned": 39,
    "applicable_max": 100,
    "normalized_score": 39,
    "compliance_deductions": 0,
    "final_score_100": 39,
    "band": "High Revenue Risk",
    "implied_conversion_rate": "15%-34%"
  },
  "coaching_output": {
    "top_3_fixes": [
      "Replace bare starting fee with Bracket + Clinical Context (3D scan, retainers, follow-up).",
      "Mention interest-free finance (subject to status) and differentiate on competitor price objection.",
      "Proactively invite to book with a Dual-Close and capture mobile + email before hanging up."
    ],
    "recommended_drill_id": "drill_invisalign_price_and_capture"
  }
}
```
