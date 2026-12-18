# Playbook diagrams

Created 18 self-contained SVGs in `public/diagrams/` and a responsive review page at `/static/diagrams/index.html`. Each image uses a 640 × 240 viewBox, a 5.4-second CSS loop and a static end state for reduced motion. The review page links each title to its SVG.

All 18 filenames and titles match the current playbook. XML, CSS, label counts and file sizes passed validation. The largest SVG is 5,100 bytes. I rendered and inspected all 18 static frames at 360 px with librsvg.

Browser playback remains unverified. The workspace blocked Chromium startup and local HTTP serving, and the in-app browser blocked local file URLs. Check the review page once with normal motion and once with reduced motion before the booth demo.
