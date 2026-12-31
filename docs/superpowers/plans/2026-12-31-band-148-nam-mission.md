# BAND-148: plan for the walkable street and the Nam mission

Spec: [Hỏi cung Nam](../specs/2026-12-31-band-148-nam-mission-design.md). Code in `frontend/src/features/journey/street`, route `/journey/detective-town/street`.

1. **Rules first, without drawing.** `logic/mission.ts`: a reducer over segments (trail, shop, chase, end), the six questions with their wrong answers, forks, saving. Tests cover the spec tables.
2. **Grey boxes.** `data/map.ts` with plain boxes, a placeholder Bu and Nam, a fixed camera, the word bar and the notebook. Reused from the town: `stepPlayer`, `collide`, `toPlace`, `toZones`, ink, materials, quality. New options in the town are optional and default to what the alley does today.
3. **Play it** with real held keys (raw CDP, a read-only state for steering, no teleport). Fix what is slow, long or confusing.
4. **Look.** Night rain light, houses, shop, stall, Bu and Nam in 3D, wet road, lanterns, torch.
5. **Sound and reactions.** Polly lines, Web Audio, cat, wind chime, drinks machine, puddles, radio.
6. **Check.** Every wrong answer, wrong gates, wrong turns, reload, mute, less motion, small screen, the alley. Frame rate and first load. CI, PR #149.

The street runs east-west and the camera looks north from above, so what is near stays low and what is far may be tall. Whatever still stands between the camera and Bu is taken out of the picture.

```
        plaza -- stairs (wrong)
          |  \__ gate ______
  lights  |  (after red)    |
 (wrong)  |                 |
 shop--yard--lane---x---x---x (wrong) 
  |  gate   stall                |
 street: Bu's house, tyres, flowers + blue gate, blue gate + stall, green gate, back from the chase
 canal
```
