# DESIGN.md · Tournure

Direction: "le classique", chosen by the owner. It is the familiar look of game-based language apps: bright colours, big round raised buttons and a mascot. Mode: operate (an app the learner uses every day).

## Identity
- Name: **tournure**, a lowercase wordmark in Fredoka 700, brand blue.
- Mascot: **Bulle**, a yellow comic speech bubble with a blue curl on top (the "tournure"). It is drawn in code by `mascot(mood, size)` in `src/core.js`.
  - Moods: `happy`, `wave`, `cheer`, `sad`, `think`, `sleep`.
  - Use: cheer on a right answer or at the end of a lesson, sad on a mistake, sleep when out of hearts or on a locked level, think on traps and empty states.

## Colour
| Token | Light | Dark | Use |
|---|---|---|---|
| --brand | #2B6BF3 | #5B95FF | Main actions, active navigation |
| --sun | #FFC531 | same | Completed steps, XP, badges, the mascot |
| --mint | #168A47 | #3DD07E | Right answers |
| --coral | #D92D44 | #FF6B7D | Mistakes, hearts |
| --flame | #FF8A00 | same | Streak, combos |

- Each level has its own colour (`LC`): A1 #15803D, A2 #2B6BF3, B1 #7C3AED, B2 #DB2777, C1 #C2410C, C2 #0F766E.
- Every level colour carries white text at 4.6:1 or more.

## Type
- Fredoka (500–700) for display text: titles, big numbers, the wordmark.
- Nunito (400–900) for everything else.
- Buttons and navigation labels use uppercase Nunito 900 with +0.06em letter spacing.

## Shape and depth
- Radii: 16px for buttons, 20–24px for cards, round for path nodes.
- Depth is a hard bottom edge (`0 4px 0` in a darker shade of the same colour). On press, `translateY(4px)` and the edge drops to 0.
- Blurred shadows are only for floating layers (menu, word pop-up, toast), and they are always neutral black.

## Motion
- Ease-out `cubic-bezier(.23,1,.32,1)`, under 300 ms. A spring is used only for the mascot's hop.
- Moments:
  - the feedback sheet slides up;
  - a right option pops, a wrong one shakes;
  - the heart shakes when you lose one;
  - the mascot hops or droops;
  - the end-of-lesson tiles come in one after another (80 ms stagger);
  - the "Commencer" bubble bobs on the path.
- `prefers-reduced-motion` turns every animation off, and the content stays visible.

## Layout
- Desktop: a left sidebar (256px), a top bar with the stats, and content up to 1140px wide.
- Mobile: a bottom tab bar, and safe areas respected on every edge.
- The path zigzags, changing direction from one unit to the next, with Bulle on the opposite side.
