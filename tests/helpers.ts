import { STEP, type Controls, type Flight, type FlightEvent } from '../src/game/flight';

export const still: Controls = { x: 0, y: 0, goal: null, throwing: false };

/** Steps a flight until it ends or the time is up; returns everything that happened. */
export const fly = (flight: Flight, controls: (flight: Flight) => Controls, seconds = 600): FlightEvent[] => {
  const events: FlightEvent[] = [];
  for (let t = 0; t < seconds && flight.phase === 'flying'; t += STEP) {
    flight.step(controls(flight));
    events.push(...flight.drainEvents());
  }
  return events;
};
