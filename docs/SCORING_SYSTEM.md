# MHealth Official Scoring System

## 1. Official Study-Type Checklists & Ceilings
Extracted directly from `static-old/چک لیست داوری چکیده های ارسالی.docx`:
- **Original Research (اصیل / اریجینال)**: Maximum **100** points (Title 3, Intro 7, Methods 30, Results 35, Discussion 20, Keywords 5)
- **Meta-Analysis (فراتحلیل / متاآنالیز)**: Maximum **80** points (Title 3, Intro 7, Methods 30, Results 15 [PICO 10 + Statistical Meta-Analysis 5], Discussion 20, Keywords 5)
- **Systematic Review (مروری سیستماتیک / نظام‌مند)**: Maximum **75** points (Title 3, Intro 7, Methods 30, Results 10 [PICO 2.5×4], Discussion 20, Keywords 5)
- **Scoping Review (مروری حوزه‌ای / اسکوپینگ)**: Maximum **71** points (Title 3, Intro 7, Methods 30, Results 6 [PCC + Evidence Sources 1.5×4], Discussion 20, Keywords 5)

## 2. Score Calculation & Normalization
Implemented in `backend/src/modules/reviews/scoring.util.ts`:
- **Raw Score**: Sum of numeric scores awarded across all applicable criteria.
- **Max Possible Score**: Sum of maximum scores of all applicable criteria (optional criteria marked `isNotApplicable = true` are excluded).
- **Normalized Score (0–100)**:
  $$\text{Normalized Score} = \text{round}\left(\frac{\text{Obtained Score}}{\text{Maximum Possible Score}} \times 100,\ \text{roundingDigits}\right)$$
- **Aggregate Statistics**: Average, Median, Variance, Standard Deviation, Min, Max, and Reviewer Disagreement (`max - min`).
- **Advisory Policy**: Rankings in `/decisions` are strictly advisory; final editorial decisions require explicit human confirmation.
