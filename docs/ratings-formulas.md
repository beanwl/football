# Ratings Formulas

The first web version uses a transparent, replaceable ratings layer rather than trying to exactly
clone every LH Football rating formula on day one.

## Inputs

From normalized nflverse data, the builder looks at:

- team points for / against
- team passing yards
- team rushing yards
- turnovers and takeaways
- sacks and interceptions
- player-level passing, rushing, receiving, return, kicking, and punting totals

## Output buckets

### League ratings `[8]`

These act as top-line team strength indicators:

1. scoring strength
2. scoring prevention
3. passing strength
4. rushing strength
5. turnover margin
6. sack production
7. interception production
8. overall point differential

### Team ratings `[5]`

These compress the team into game-facing dimensions:

1. passing
2. rushing
3. defense
4. takeaway pressure
5. ball security

## Scaling

The current implementation maps real values into LH-style `1..99` ratings with:

- a baseline expected season value
- a scale spread for that metric
- a clamp to keep extreme seasons playable

This is intentionally simple so it can be tuned after simulation testing.

## Era handling

The first version adjusts metadata by era:

- pre-1962
- 1962-1973
- 1974-1977
- 1978-1993
- 1994-2007
- 2008-2010
- 2011-2015
- 2016-2017
- 2018-2022
- 2023
- 2024
- 2025+

The next refinement step should make the baselines themselves era-aware so 1970 and 2024 offenses
do not get normalized against the same passing environment.
