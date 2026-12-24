/** Who pulls the sleigh. They look different and fly the same. */
export interface Team {
  id: 'reindeer' | 'huskies' | 'unicorns' | 'bears';
  name: string;
  /** Granted wishes needed to have them. */
  wishes: number;
}

export const TEAMS: readonly [Team, ...Team[]] = [
  { id: 'reindeer', name: 'Reindeer', wishes: 0 },
  { id: 'huskies', name: 'Huskies', wishes: 5 },
  { id: 'unicorns', name: 'Unicorns', wishes: 12 },
  { id: 'bears', name: 'Polar bears', wishes: 20 },
];

export const teamById = (id: string): Team => TEAMS.find((team) => team.id === id) ?? TEAMS[0];
