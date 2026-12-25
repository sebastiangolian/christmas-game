import { isDamaged, readChallenge, type Challenge } from './game/challenge';
import { dayOf } from './game/daily';
import { isDamagedGift, readGift, type Gift } from './game/gift';
import { isDamagedJourney, readJourney, type Luggage } from './journey';

/** What somebody has sent in a link: a flight of a friend, a present, or the player's own journey. */
export interface Letter {
  challenge: Challenge | null;
  luggage: Luggage | null;
  gift: Gift | null;
}

/** The part of the address behind the `#`, where links carry what they bring. */
export class Inbox {
  /** The part that is open now. */
  private opened = '';

  /** Reads the address, if there is something in it. */
  look(): Letter | null {
    const letter = { challenge: readChallenge(location.hash), luggage: readJourney(location.hash, dayOf(new Date())), gift: readGift(location.hash) };
    return letter.challenge || letter.luggage || letter.gift ? letter : null;
  }

  open(): void {
    this.opened = location.hash;
  }

  /** The address forgets a letter that is done with, so the next visit begins with the title. */
  close(): void {
    // Another link may be waiting there by now.
    if (this.opened && location.hash === this.opened) this.clear();
    this.opened = '';
  }

  clear(): void {
    history.replaceState(history.state, '', location.pathname + location.search);
  }

  /** What to say about an address that nobody can read, if it is one. */
  get damage(): string | null {
    if (isDamaged(location.hash)) return 'This challenge is damaged: a part of the link is missing. Ask your friend to send it again.';
    if (isDamagedGift(location.hash)) return 'This present is damaged: a part of the link is missing. Ask your friend to send it again.';
    if (isDamagedJourney(location.hash, dayOf(new Date()))) return 'This journey is damaged: a part of the link is missing. Copy the whole link once more.';
    return null;
  }
}
