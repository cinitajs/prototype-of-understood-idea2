---
name: "UNDERSTOOD — EdTech SaaS Design System"
description: "Clean, trustworthy, light-mode EdTech SaaS design system built around Deep Indigo, Electric Blue, Soft Teal, and crisp Slate neutrals for student and teacher workflows."
---

## Overview

UNDERSTOOD is an interactive educational SaaS platform built around the philosophy *"Understanding is more than saying YES."* The interface balances academic trustworthiness with approachable clarity so students feel safe expressing confusion and teachers can act on real learning evidence.

- **Brand Personality:** Trustworthy, clear, academically grounded, calm, and encouraging.
- **Target Audience:** Students (expressing difficulties, explaining to peers, collaborating, checking understanding) and teachers (monitoring comprehension, reviewing feedback, publishing alternative explanations, reading reports).
- **Design Style:** Modern EdTech SaaS — clean light-mode surfaces (`#F8FAFC` canvas with `#FFFFFF` cards), generous whitespace, crisp 1px borders, subtle ambient shadows, clear typographic hierarchy, and purposeful status indicators.
- **Do's and Don'ts:**
  - **Do** use rounded cards (`12px`–`16px`), subtle borders, clear visual hierarchy, consistent `8px` spacing rhythm, and meaningful Material Symbols icons.
  - **Do** pair status colors with icons and plain-language labels so color is never the sole signal.
  - **Do** keep layouts ready for future Arabic and RTL localization by using logical spacing (`ps-`, `pe-`, `ms-`, `me-`) where appropriate and clean flex/grid alignment.
  - **Don't** use excessive gradients, neon blobs, crowded dashboards, unnecessary animations, childish cartoon aesthetics, or generic AI-dashboard chrome.
  - **Don't** use `backdrop-blur` or glassmorphism on headers or cards.

## Colors

The palette anchors on **Deep Indigo** (`#4338CA`) for primary actions and brand authority, **Electric Blue** (`#3B82F6`) for interactive highlights and secondary data series, and **Soft Teal** (`#14B8A6`) for positive learning moments and accent highlights. Surfaces stay bright and calm with `#F8FAFC` background and `#FFFFFF` cards, paired with **Dark Navy** (`#0F172A`) primary text and **Slate Gray** (`#64748B`) secondary text.

- **Deep Indigo (`primary`):** Primary CTAs, active navigation states, key brand badges.
- **Electric Blue (`secondary`):** Links, secondary chart series, collaboration accents.
- **Soft Teal (`tertiary` / `accent`):** Understanding milestones, peer explanation badges, positive highlights.
- **Semantic Status:** Amber (`warning`) for emerging difficulties or pending review, Soft Red (`error`) for repeated mistakes or validation errors, and Green (`success`) for mastery and approved content.

```yaml
colors:
  deep-indigo: "#4338CA"
  electric-blue: "#3B82F6"
  soft-teal: "#14B8A6"
  slate-gray: "#64748B"
  dark-navy: "#0F172A"
  light:
    primary: "#4338CA"
    on-primary: "#FFFFFF"
    primary-container: "#E3DFFF"
    on-primary-container: "#1F00A4"
    secondary: "#3B82F6"
    on-secondary: "#0F172A"
    secondary-container: "#D8E2FF"
    on-secondary-container: "#002E6A"
    tertiary: "#14B8A6"
    on-tertiary: "#00201C"
    tertiary-container: "#CCFBF1"
    on-tertiary-container: "#003731"
    background: "#F8FAFC"
    on-background: "#0F172A"
    surface: "#FFFFFF"
    on-surface: "#0F172A"
    surface-container-low: "#F1F5F9"
    on-surface-container-low: "#0F172A"
    surface-container: "#E2E8F0"
    on-surface-container: "#0F172A"
    on-surface-variant: "#475569"
    outline: "#CBD5E1"
    outline-variant: "#E2E8F0"
    warning: "#D97706"
    on-warning: "#2A2A2A"
    warning-container: "#FEF3C7"
    on-warning-container: "#78350F"
    error: "#DC2626"
    on-error: "#FFFFFF"
    error-container: "#FEE2E2"
    on-error-container: "#7F1D1D"
    success: "#059669"
    on-success: "#1C1C1C"
    success-container: "#D1FAE5"
    on-success-container: "#064E3B"
```

## Typography

UNDERSTOOD pairs **Red Hat Display** for headings and hero statements with **Inter** for UI controls, body copy, and data-dense tables, and **Fira Code** for class join codes and tabular identifiers. Every display and headline level above `32px` provides a `-mobile` counterpart for `390px` viewports. Numeric figures in dashboards, quizzes, and analytics carry `tabular-nums`.

```yaml
typography:
  display-lg:
    fontFamily: "Red Hat Display"
    fontSize: 48px
    fontWeight: 700
    lineHeight: 56px
    letterSpacing: -0.75px
  display-lg-mobile:
    fontFamily: "Red Hat Display"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 38px
    letterSpacing: -0.5px
  headline-lg:
    fontFamily: "Red Hat Display"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 44px
    letterSpacing: -0.5px
  headline-lg-mobile:
    fontFamily: "Red Hat Display"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Red Hat Display"
    fontSize: 24px
    fontWeight: 600
    lineHeight: 32px
    letterSpacing: -0.25px
  headline-sm:
    fontFamily: "Red Hat Display"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: 0px
  title-lg:
    fontFamily: "Inter"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 26px
    letterSpacing: 0px
  title-md:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 21px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Inter"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
  label-md:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.2px
  label-sm:
    fontFamily: "Inter"
    fontSize: 11px
    fontWeight: 500
    lineHeight: 14px
    letterSpacing: 0.25px
  mono-md:
    fontFamily: "Fira Code"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0.5px
```

## Layout & Spacing

The platform uses a **Fixed-Max-Width Grid** (`1280px` container) for the public marketing site and a **Fluid App Shell** with a collapsible `256px` left sidebar and `12`-column main content grid for student and teacher dashboards. On tablet (`768px`) and mobile (`390px`), multi-column grids collapse to single-column stacks and the sidebar moves into a toggleable drawer/top bar. Spacing follows an `8px` base grid with `4px` micro-steps.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 48px
  page-margin: 24px
```

## Elevation & Depth

Hierarchy is established primarily through surface contrast (`#F8FAFC` background vs. `#FFFFFF` surface cards) and crisp `1px` `outline-variant` (`#E2E8F0`) borders rather than heavy drop shadows. Interactive cards and dropdowns use subtle, low-opacity ambient shadows (`0 1px 3px rgba(15, 23, 42, 0.06)`). Never pair heavy shadows with thick borders, and never stack containers more than two levels deep.

## Shapes

Cards, inputs, and interactive controls use approachable, consistent corner radii: `8px` for buttons and form inputs, `12px` for standard cards and modals, `16px` for featured hero containers, and `9999px` for status pills and avatars. Inner elements inside padded containers step their radius down cleanly.

```yaml
rounded:
  sm: 4px
  DEFAULT: 8px
  md: 12px
  lg: 16px
  xl: 24px
  full: 9999px
```

## Motion & Micro-interaction

Motion is crisp, purposeful, and restrained. Button hovers, tab switches, and focus rings respond within `120ms`; drawers and panels enter over `220ms` with smooth deceleration. Nothing loops or bounces, and `prefers-reduced-motion` is respected.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone of voice:** Supportive, clear, and respectful. Never patronizing to students, never diagnostic or judgmental toward learners. Learning Insights always cite evidence and use neutral phrasing (*"Possible difficulty detected"* rather than *"Student failed"*).
- **Capitalisation:** Sentence case for headings, navigation items, form labels, and table headers; title case only for proper nouns and the brand name **UNDERSTOOD**.
- **Button and action labels:** Action-oriented verb phrases (*"Report a difficulty"*, *"Publish explanation"*, *"Check understanding"*), never bare *"Submit"* or *"OK"*.
- **Numbers and dates:** Use `tabular-nums` for percentages, quiz scores, and counts; format dates consistently (e.g., `Dec 13, 2026`).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`
- **Typography** → `@components/typography.html` — `typography-display`, `typography-body`, `typography-label`
