# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack
Plain static HTML, CSS and ES modules. No build step. Hosted on GitHub Pages.

## Users
Inferred from the brief, not yet confirmed: people practising their basketball jump shot on their own (in a driveway, gym or at home), and parents or coaches filming a player. They have a phone or a laptop and no one beside them who can say what is wrong with the shot.

## Product Purpose
Film one jump shot with a phone or laptop camera and hear the one thing to fix next. The page finds the shot, marks the dip, set point, release and landing, measures up to ten form checkpoints, and picks the first one worth working on.

## Positioning
The whole check runs in the browser. The video never leaves the device, there is no account and nothing to install, and the coaching is rule-based, so the same shot gets the same answer.

## Operating Context
The camera is propped up a few steps away, with a countdown so the shooter can get into place. The player hears the result from the court. Side-on is the best view for legs, arc and timing; facing the shooter is best for elbow line and drift.

## Capabilities and Constraints
- Records with the device camera (a choice of cameras), or takes a video file. No sound is recorded.
- Pose tracking: MediaPipe Pose Landmarker, Lite or Full.
- Spoken coaching: recorded Kokoro voice clips.
- A 3D ideal one-motion jump shot to orbit, slow down and step through.
- Measures come from flat video, so they are estimates.
- Tennis, golf and baseball sims exist in the app. They are secondary and stay out of the way for now.
- Not tested on a physical iPhone yet. Do not claim specific device support beyond "modern browsers".

## Brand Commitments
Name: Sportswing. Domain: sportswing.app. Plain words, short sentences.

## Evidence on Hand
The working app, the 3D jump shot, the coaching text in `bball-coach.js`. No testimonials, user numbers, accuracy figures or player results exist. Do not invent them.

## Product Principles
1. Basketball first.
2. One fix at a time.
3. Say what was measured, and say when something could not be judged.
4. The player's video is the player's.

## Accessibility & Inclusion
Captions on the video, keyboard access, reduced motion respected.
