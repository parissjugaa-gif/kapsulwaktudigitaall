# Project memory

## Product intent & audience

- Capsule/letters product: participants write letters (with photos, voice notes) to be opened after a future unlock moment (~5 years, "a voice from your past").
- Memory Wall: shared post-opening space for photos, reactions, and filtered galleries.
- Participants join via a join flow that includes privacy consents.

## Brand personality & voice

- Warm, sentimental, ceremonial tone — the letter opening is framed as a ritual/ceremony ("A voice from your past").
- Privacy-first framing in UI copy (vault, consent, sealed).

## Visual design & UX direction

- Cinematic photo filters on galleries and opening ceremony: Original, Sepia, Golden Hour, Vintage, Silver, Noir; live-applied with smooth transitions.
- Curated custom reaction emoji set: ✨ 💛 🌟 🕯️ 🕊️ 🤍 🌿 ⭐ — one of each per member, tap-to-toggle counts.
- Voice recorder UX: live timer, stop/re-record, one voice note per letter, 2-minute cap.
- Print view: includes voice note reference; PDF prints photos in original colors for fidelity.
- Players embedded in the letter-opening ceremony experience.

## Decisions, constraints & rationale

- Voice notes and letter photos stored in a private vault; voice notes never shared on the Memory Wall — photos only, and only with explicit join-flow consent.
- Memory Wall photos served via short-lived signed URLs; no permanent public links.
- Reactions validated server-side: only accepted after the official opening moment, decided by server clock (not client devices).
- Build/typecheck verified passing after feature additions.

## Open questions & assumptions

- Unlock timing assumed tied to a fixed "opening moment" (~5 years); exact configuration mechanism not yet defined.
- Audio format, storage size limits, and playback fallbacks (e.g., transcription) unexplored.
- Whether reactions/filters should apply to future post-opening content types is undecided.