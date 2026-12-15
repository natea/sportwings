---
name: Sportswing
description: One jump shot, frozen at six moments on a painted court.
colors:
  green: "#0b6b4c"
  deep: "#0a2e22"
  pink: "#ff9db6"
  mint: "#bfe6dc"
  ball: "#ff7a2f"
  line: "#ffffff"
typography:
  display: { fontFamily: Archivo, fontWeight: 820, fontStretch: "125%", lineHeight: 0.96, letterSpacing: "-0.03em" }
  body: { fontFamily: Archivo, fontWeight: 400, lineHeight: 1.5 }
rounded: { control: "999px" }
---

# Design

This covers the landing page (`index.html`, `site/`), the share image and the explainer video. The app (`app.html`) keeps its own dark look and green accent.

## Overview
The idea is a stop-motion photo: one shot, six moments, all standing on the same painted line. The moment being talked about is in full colour with its joints drawn. The others wait, faded. Every number shown is the coach's own result for that clip.

## Colors
Whole sections are one flat court color: green, pink or mint, with deep green for the footer. Text is white on green and deep green on pink or mint. Orange is the ball: it marks the main button, the shooting arm and keyboard focus, and nothing else.

## Typography
Archivo only. Headings are expanded and heavy, in sentence case. Body text is normal width and at most 62 characters wide. Numbers use tabular figures.

## Elevation
Flat. White painted lines, not shadows or cards, separate things. The only shadow is under the app screenshot.

## Components
- **Main button:** orange pill, deep green text, 60px high. White on hover.
- **Moment buttons:** plain text on pink. The current one is a deep green pill.
- **Checks list:** white rule, expanded heading, one plain question.
- **Contact form:** on mint. Sports are outlined pills, deep green when picked. Fields are white with a deep green line.
- **Court diagram:** drawn to look like the same court, with the camera position and distance on it.

## Do's and Don'ts
- Do show the 3D player and real results. Don't invent players, quotes, user counts or accuracy figures.
- Do keep basketball first. Other sports get the contact section at the end of the page and one line in the footer.
- Do respect reduced motion: the sequence starts on Release and nothing plays by itself.
- Don't add gradients, icon grids, or rows of cards.
