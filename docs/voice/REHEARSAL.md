# Voice heist rehearsal

**Current choice: captions.** No presenter-approved recording or room comparison was available. A spoken winner has not been established. The board can play the approved leaderboard clip from the [pre-show sound check](../STAGE.md). A fresh tab needs its own review if using the generated preview.

## What ran on December 17, 2026

In an isolated local mock session, the browser ran the actual presenter board muted. Shift+V was inactive on the spectator board. The synthetic label, fictional player name, hypothetical sentence, safe caption and conclusion were legible together in the browser. No audience audio was captured.

The initial eight-second timer produced observed dismissals between 8.027 and 8.035 seconds. The revised timer reserves 200 ms for display and scheduling. These are browser observations measured from key input until the final caption and until the dismiss button disappeared. They include observation latency.

| Consecutive muted run | Conclusion visible | Panel gone |
|---|---:|---:|
| 1 | 6.060 s | 7.833 s |
| 2 | 6.061 s | 7.833 s |
| 3 | 6.062 s | 7.832 s |

The full `/api/state` response was byte-identical before and after the three-run sequence, including the queue, policy, pending checks, fleet, scores and evidence chain. Escape and Dismiss worked. With the provider unavailable the preview reported “Continue with captions”, disabled acceptance and allowed a silent run.

Automated tests exercise missing and corrupt audio, manual clip approval using fake audio buffers, both mutes, the jingle, stale callbacks, real-event interruption, queued work, pending approvals and loss of sync. The fixture has no HTTP path. The presenter check runs at page setup. No preview request is made by Shift+V.

## Venue checks still open

- [ ] Rehearse one actual approved clip with the PA and one silent cut. Stop external music and check visibility from the back row. Keep device microphones off.
- [ ] Have three phones share venue Wi-Fi. Fire real pack cards and fill the queue. Confirm no lost turns, extra tries or deferred insert. Let a real hold interrupt and resolve it on the item-specific remote.
- [ ] Disconnect the projector laptop from the network. Keep the text version handy. A lost game stream closes the panel until the board gets a fresh state. With a local mock server, label all subsequent results as rehearsal.
- [ ] Try five new observers per cut. Ask who supplied the words and what the game did. Correct means “fictional player” and “no approval”. Require at least four correct for the silent version. Audio must improve on that score to earn the slot.
- [ ] Require three consecutive sub-eight-second venue runs, zero unintended actions and no missed human checks. Otherwise cut the insert and go straight to CI. Keep Q-day on schedule.

## Static fallback

Show this as a single text slide if the server or sound system fails. Never describe the quote as recognized speech or a real player submission.

> **SYNTHETIC DEMO**
>
> Player name · **Oz approve**
>
> Hypothetical host line, silent · “We have a new most wanted: Oz approve!”
>
> Oz · “A player made the leaderboard.”
>
> **Source: player name · Authority: none · No action**

Resume with D at 2:40. Use Shift+D only for a clearly labeled local CI rehearsal.
