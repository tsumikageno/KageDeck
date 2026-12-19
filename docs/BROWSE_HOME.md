# Browse Home

The Stage opens on a lightweight media home before showing the advanced player. The goal is to give everyday users an obvious place to choose something without removing the detailed tools.

## User flow

1. The Stage opens on **Browse your nook**.
2. The home shows Continue Watching, Live TV, Archive, Featured Radio, and Music.
3. Cards use logos/posters when available and fall back to a media icon.
4. Selecting a card switches to the existing Stage player.
5. **Back to Browse** returns to the card layout while playback remains mounted.
6. The mini-player stays in the lower-right on desktop/tablet and becomes a bottom dock on phones.

## Responsive and accessibility behavior

- Phone cards use horizontally scrollable rails so cards remain readable at narrow widths.
- Tablet and desktop cards use responsive grids.
- Cards are native buttons with visible keyboard focus rings.
- Search is a real labeled `type="search"` input and can be submitted with Enter.
- Empty states explain whether the catalog is loading, the library is empty, or the search has no matches.
- Logos, posters, and the mini-player artwork use an icon fallback when no image is available.

## Search scope

Browse search currently indexes data already available in the app:

- the shared English IPTV catalog;
- curated Featured Radio stations;
- loaded music tracks;
- pinned TV and movie media.

Remote Archive.org discovery remains in the detailed Archive destination because it requires an explicit network search. The search result rail labels each match by source and uses the same playback/open actions as the normal Browse sections.

## Recommendation model

Recommendation history is local to the browser and stored under:

```text
kagedeck.mediaActivity.v1
```

Each activity record contains a media id, media kind, category, play count, and last-played timestamp. `src/utils/mediaRecommendations.ts` ranks candidates using:

- recent activity: 45%;
- item frequency: 30%;
- category affinity: 20%;
- media-kind affinity: 5%.

The history is bounded to 200 items. Failed audio streams receive a ten-minute unavailable window, are omitted from Browse rankings during that window, and featured radio playback tries the next ranked station.

## Main components

- `src/components/StageBrowseHome.tsx` — Browse sections, cards, responsive layout, and unified local search results.
- `src/components/StageMiniPlayer.tsx` — persistent compact player shown while Browse is visible.
- `src/components/PageLoadingShell.tsx` — reusable page, content, and modal loading shells for lazy-loaded areas.
- `src/utils/mediaRecommendations.ts` — local activity storage, scoring, ranking, and temporary unavailable handling.
- `src/App.tsx` — shared catalog state, playback transitions, activity recording, and single playback source of truth.

## Deliberate boundaries

- The existing `StagePanel` remains mounted as the only playback implementation.
- Visualizer behavior and saved preferences remain available through Advanced Stage settings.
- Recommendation history does not leave the browser and does not change existing saved-media formats.
- Remote availability is not guaranteed by a browser probe; CORS or provider outages can still affect playback.
