import type { Chattiness } from '@/storage/settings';

export type TurnOptions = {
  signal: AbortSignal; // aborted by a safety pause or the end of the ride
  chattiness: Chattiness;
  say: (text: string) => void; // speak to the rider
  trace?: (text: string) => void;
};

// An agent acts on one request from the rider ("note that the climb after the bridge is steep",
// "add milk to the shopping list") and returns what it did.
export interface RideAgent {
  readonly name: string;
  runTurn(utterance: string, options: TurnOptions): Promise<string[]>;
  release(): Promise<void>;
}

export class TurnAborted extends Error {
  constructor() {
    super('turn aborted');
  }
}
