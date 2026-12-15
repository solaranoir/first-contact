import {
  GameStateSchema,
  type Command,
  type CommandResult,
  type DomainEvent,
  type GameState,
} from './schemas.ts';
import { createInitialState, reduceGameState, type NewGameOptions } from './reducer.ts';
import { clampPositionToLocation } from './worldRules.ts';

export type StateListener = () => void;
export type EventListener = (events: readonly DomainEvent[], state: GameState, command: Command) => void;

export interface GameStore {
  getSnapshot: () => GameState;
  subscribe: (listener: StateListener) => () => void;
  subscribeEvents: (listener: EventListener) => () => void;
  dispatch: (command: Command) => CommandResult;
  hydrate: (nextState: GameState) => GameState;
  reset: (options?: NewGameOptions) => GameState;
  getListenerCounts: () => { stateListeners: number; eventListeners: number };
}

export function createGameStore(initialState: GameState = createInitialState()): GameStore {
  let currentState: GameState = sanitizeState(initialState);
  const stateListeners = new Set<StateListener>();
  const eventListeners = new Set<EventListener>();

  function sanitizeState(raw: GameState): GameState {
    const parsed = GameStateSchema.parse(raw);
    return {
      ...parsed,
      position: clampPositionToLocation(parsed.location, parsed.position),
    };
  }

  function notifyState(): void {
    for (const listener of stateListeners) {
      listener();
    }
  }

  return {
    getSnapshot(): GameState {
      return currentState;
    },

    subscribe(listener: StateListener): () => void {
      stateListeners.add(listener);
      return () => {
        stateListeners.delete(listener);
      };
    },

    subscribeEvents(listener: EventListener): () => void {
      eventListeners.add(listener);
      return () => {
        eventListeners.delete(listener);
      };
    },

    dispatch(command: Command): CommandResult {
      const result = reduceGameState(currentState, command);
      if (!result.ok) {
        return result;
      }
      if (result.state !== currentState) {
        currentState = result.state;
        notifyState();
      }
      if (result.events.length > 0) {
        for (const listener of eventListeners) {
          listener(result.events, currentState, command);
        }
      }
      return result;
    },

    hydrate(nextState: GameState): GameState {
      currentState = sanitizeState(nextState);
      notifyState();
      return currentState;
    },

    reset(options?: NewGameOptions): GameState {
      currentState = createInitialState(options);
      notifyState();
      return currentState;
    },

    getListenerCounts() {
      return {
        stateListeners: stateListeners.size,
        eventListeners: eventListeners.size,
      };
    },
  };
}

export const gameStore = createGameStore();
