---
title: [A feature rövid, beszédes címe]
size: [S, M vagy L]
---

## Cél és rögzített döntések
<!-- adf:goal — State the goal in 2–3 sentences, then list every decision made with the user. -->

[Mi készül el, kinek, és miért jó neki.]

- **[Döntés]:** [mit választottunk, és miért]

## Mi van meg, mi hiányzik
<!-- adf:context — Refer to code by name (file, function), never by line number. -->

- **Megvan:** [amire építeni lehet]
- **Hiányzik:** [amit el kell készíteni]

## Lépések
<!-- adf:steps — Each step must fit in one conversation. -->

### 1. [A lépés neve]
<!-- adf:step -->

[Mi készül el ebben a lépésben.]

<!-- adf:covers --> Lefedi: [K1, K2]
<!-- adf:check --> Ellenőrzés: `[parancs]` → [várt eredmény]
<!-- adf:danger --> Veszélyes: [nincs, vagy ⚠️ és az ok]

## Telepítés
<!-- adf:rollout — Size L only; delete this section for S and M. -->

[Milyen sorrendben kerül élesbe, és hogyan lehet visszavonni.]

## Kész, ha…
<!-- adf:acceptance — List acceptance criteria as K1, K2… in IF–THEN form; at least one "must NOT happen" per part. -->

### [A rész neve, például: Keresés]

- **K1:** HA [valami történik], AKKOR [ez az eredmény].
- **K2:** HA [valami történik], AKKOR [ez] NEM történik meg.

## Nyitott kérdések
<!-- adf:open-questions — Must be empty before approval. -->

- [Amit még el kell dönteni.]
