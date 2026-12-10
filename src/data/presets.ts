import type { AudioTrack, VideoLoopItem } from '../types/media';

export const PRESET_BACKDROPS: VideoLoopItem[] = [
  {
    id: 'preset:orbital-station',
    title: 'Orbital Eclipse Bay',
    kind: 'backdrop',
    url: '/src/assets/images/stage_orbital_station_1796871151022.jpg',
    source: 'preset',
    format: 'STAGE',
  },
  {
    id: 'preset:rainy-arcade',
    title: 'Midnight Safehouse Rain',
    kind: 'backdrop',
    url: '/src/assets/images/stage_rainy_arcade_1796871152063.jpg',
    source: 'preset',
    format: 'STAGE',
  },
  {
    id: 'preset:monolith-temple',
    title: 'Basalt Monolith Sanctuary',
    kind: 'backdrop',
    url: '/src/assets/images/stage_monolith_temple_1796871152725.jpg',
    source: 'preset',
    format: 'STAGE',
  },
];

export const BUILTIN_SYNTH_TRACKS: AudioTrack[] = [
  {
    id: 'synth:obsidian-citadel',
    title: 'Obsidian Citadel',
    artist: 'Built-in Ambient Synth',
    album: 'Built-in Soundscapes',
    url: '',
    source: 'synth',
    format: 'SYNTH',
    synthPreset: 'obsidian-citadel',
    durationSec: 240,
  },
  {
    id: 'synth:suborbital-drift',
    title: 'Suborbital Drift',
    artist: 'Built-in Ambient Synth',
    album: 'Built-in Soundscapes',
    url: '',
    source: 'synth',
    format: 'SYNTH',
    synthPreset: 'suborbital-drift',
    durationSec: 240,
  },
  {
    id: 'synth:safehouse-rain',
    title: 'Safehouse After Midnight',
    artist: 'Built-in Ambient Synth',
    album: 'Built-in Soundscapes',
    url: '',
    source: 'synth',
    format: 'SYNTH',
    synthPreset: 'safehouse-rain',
    durationSec: 240,
  },
];
