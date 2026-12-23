# Draft requests

The first 10 jobs for the factory. Each becomes a GitHub issue once approved.

## 1. Goal bar

A bar showing progress to a goal, such as "Subs 37 / 50". The label, current number and target come from the address. The bar never goes past full, and a missing or zero target must not break it.

## 2. Rotating messages

Show a list of short messages one at a time, such as social links and rules, fading between them. The messages and the seconds between them come from the address. With one message, it just stays up.

## 3. Countdown: show hours

Bug: a 90 minute countdown shows `90:00`. From one hour up it should show `1:30:00`. Shorter times stay as they are.

## 4. Countdown: finish at a set time

Let me give an end time like `?until=19:30` instead of a number of minutes. It uses the computer's clock. If that time has already passed today, count down to tomorrow. A time that makes no sense falls back to `minutes`.

## 5. Chat box

Show the latest chat messages with names in their Twitch colors. The channel, how many messages to keep and how long they stay come from the address. Long words must not break the layout. Hide messages that start with `!`.

## 6. Chat poll

Viewers vote by typing 1, 2, 3 or 4, and bars update live. The question and options come from the address. One vote per person; voting again changes their vote. Only a message that is just the number counts.

## 7. Death counter

A counter that moderators and the broadcaster change from chat: `!death` adds one, `!death -1` removes one, `!death 12` sets it. It ignores everyone else, never goes below zero, and keeps its number when OBS restarts.

## 8. Emote wall

When someone uses Twitch emotes in chat, the emotes float up the screen and fade. Limit how many are on screen so a busy chat can't slow the stream down.

## 9. Something fun for raids

I want something fun on screen when we get raided.

## 10. Newest follower

Show the name of the channel's newest follower, and update it when someone new follows.
