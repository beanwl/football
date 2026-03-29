# Validation Report

## Current validation coverage

- Legacy FOOT/STADIUMS import and export round-trip tests
- Deterministic simulation tests using seeded RNG
- Season schedule and standings smoke tests

## Manual validation still needed

- Compare selected imported legacy teams against the original desktop game
- Tune ratings so generated nflverse teams produce realistic scoring ranges
- Verify browser upload of `FOOT.<year>` and `STADIUMS.<year>` with real files
- Verify Cloudflare Pages deployment after Node dependencies are installed

## Known gaps

- The current simulation engine is intentionally lightweight and does not yet mirror every original
  LH Football play interaction
- nflverse normalization currently expects CSV assets and should be extended for parquet and gzip
- Browser export currently downloads canonical JSON; legacy binary export is handled by the build tool
