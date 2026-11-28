// The list of sports. Each sport will get its own rules engine (like src/engine for cricket)
// and its own scoring screen. Only sports marked `ready` can be started.
export type SportId = 'cricket' | 'kabaddi' | 'volleyball' | 'football';

export interface Sport {
  id: SportId;
  name: string;
  icon: string; // emoji, shown on chips and in the match list
  ready: boolean;
}

export const SPORTS: Sport[] = [
  { id: 'cricket', name: 'Cricket', icon: '🏏', ready: true },
  { id: 'kabaddi', name: 'Kabaddi', icon: '🤼', ready: false },
  { id: 'volleyball', name: 'Volleyball', icon: '🏐', ready: false },
  { id: 'football', name: 'Football', icon: '⚽', ready: false },
];

/** Matches saved before sports existed have no `sport`: they are cricket. */
export const sportOf = (m: { sport?: SportId }): Sport =>
  SPORTS.find(s => s.id === (m.sport ?? 'cricket')) ?? SPORTS[0];
