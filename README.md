# DistrictHyrox

A training companion app for HYROX Doubles athletes. Built by a competitor who wanted a smarter way to train — not just log workouts, but coordinate with a partner, track readiness, and follow a periodized plan that actually reflects how HYROX races are won.

**Live:** [districtroxstar.netlify.app](https://districtroxstar.netlify.app)

---

## The Problem

HYROX Doubles is a partner event. Most training apps are built for solo athletes. There's no good tool for coordinating training loads between two people, tracking equipment progressions across a race-specific periodization cycle, or surfacing real readiness signals before race day.

---

## What It Does

- **Phased periodization** — structured training blocks mapped to the HYROX Doubles race format
- **Partner coordination** — shared training visibility between two athletes
- **Equipment progressions** — tracks sled, SkiErg, wall ball, and other station-specific loads over time
- **Readiness scoring** — integrates Oura Ring and Apple Health data to surface real-time recovery and readiness signals
- **Dashboard** — web view for planning and review; mobile for in-session use

---

## Tech Stack

| Layer | Technology |
|---|---|
| Mobile | React Native · Expo · TypeScript |
| Backend | Supabase |
| Health Integration | Oura Ring API · Apple Health |
| Web | Netlify |
| Built with | Claude Code |

---

## Setup

**Prerequisites:** Node.js, Expo CLI, Supabase account

```bash
git clone https://github.com/aasaya4116/DistrictHyrox.git
cd DistrictHyrox

npm install

cp .env.example .env
# Add your Supabase URL and anon key to .env

npx expo start
```

For web: `npx expo start --web`

---

## Why I Built This

Built it to solve my own problem training for HYROX Doubles. The goal was to prove a PM can go from idea to deployed product using Claude Code — no engineering team, no months-long dev cycle. The app is live and I use it.
