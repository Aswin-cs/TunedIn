export interface LyricLine {
  time: number; // in seconds
  text: string;
}

export interface TelemetrySpecs {
  sampleRate: string;
  bitDepth: string;
  dynamicRange: string;
  codec: string;
  channels: string;
  recordingStudio: string;
  tapeMachine: string;
  microphones: string;
  masterEngineer: string;
  linerNotes: string;
}

export interface TrackTheme {
  name: string;
  accent: string;
  accentHover: string;
  accentGlow: string;
  accentSubtle: string;
  ambientTop: string;
  ambientBottom: string;
  canvas: string;
  surfaceGlass: string;
  cardBg: string;
  vinylLabel: string;
  vinylBorder: string;
  highlightText: string;
  textHigh: string;
  textMedium: string;
  textMuted: string;
}

export interface Track {
  id: number | string;
  _id?: string;
  title: string;
  artist: string;
  album: string;
  duration: string;
  durationSeconds: number;
  dateAdded: string;
  format: string;
  rate: string;
  genre: string;
  releaseYear: string;
  coverAccent: string;
  coverSecondary: string;
  vibe: string;
  lyrics: LyricLine[];
  telemetry: TelemetrySpecs;
  theme?: TrackTheme;
  poster_url?: string;
  poster_Id?: string;
  audio_url?: string;
  audio_Id?: string;
  verified?: boolean;
  verificationStatus?: string;
  plays?: number;
  likes?: number;
  aiObservation?: Record<string, unknown>;
  uploadUser?: unknown;
}

export const DEFAULT_STANDBY_TRACK: Track = {
  id: "standby",
  title: "TunedIn Studio",
  artist: "Lossless Master",
  album: "Sound Sanctuary",
  duration: "00:00",
  durationSeconds: 0,
  dateAdded: "Live",
  format: "FLAC",
  rate: "192kHz / 24-bit",
  genre: "Master Audio",
  releaseYear: "2026",
  coverAccent: "#E88C2B",
  coverSecondary: "#4E0401",
  vibe: "Warm Analog",
  lyrics: [],
  telemetry: {
    sampleRate: "192,000 Hz",
    bitDepth: "24-bit Linear PCM",
    dynamicRange: "DR14",
    codec: "FLAC Master",
    channels: "Stereo 2.0",
    recordingStudio: "Studio Sanctuary",
    tapeMachine: "Studer A800 24-track",
    microphones: "Neumann U87 Ai",
    masterEngineer: "Studio Curator",
    linerNotes: "TunedIn Lossless Audio Sanctuary. Select or play any recording from your library.",
  },
  poster_url: "",
  verified: true,
};

export const TRACKS_DATA: Track[] = [];
