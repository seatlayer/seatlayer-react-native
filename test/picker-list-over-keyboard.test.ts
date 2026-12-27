import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const keyboard = vi.hoisted(() => ({ heard: new Map<string, (event: unknown) => void>() }));
vi.mock('react-native', () => ({
  Keyboard: {
    addListener: (name: string, hear: (event: unknown) => void) => {
      keyboard.heard.set(name, hear);
      return { remove: () => keyboard.heard.delete(name) };
    },
  },
  StyleSheet: { create: <T,>(value: T) => value },
  View: 'View',
}));

import { SeatLayerPickerListOverKeyboard } from '../src/picker/listOverKeyboard';

/** Where the map's box stands in the window. */
let box: { y: number; height: number };
let tree: ReactTestRenderer;
const picker = (list: boolean) => React.createElement(
  SeatLayerPickerListOverKeyboard, { children: React.createElement('Map' as never), list },
);
const say = (name: string, top = 0) => act(() => keyboard.heard.get(name)?.({ endCoordinates: { screenY: top } }));
const room = (): number => {
  const styles = [tree.root.findByType('Map' as never).parent!.props.style].flat(9) as Array<{ marginBottom?: number } | null>;
  return styles.find((style) => style?.marginBottom !== undefined)?.marginBottom ?? 0;
};

function open(list: boolean): void {
  act(() => {
    tree = create(picker(list), {
      createNodeMock: () => ({ measureInWindow: (done: (...place: number[]) => void) => done(0, box.y, 390, box.height) }),
    });
  });
}

beforeEach(() => {
  keyboard.heard.clear();
  box = { height: 600, y: 100 };
});
afterEach(() => act(() => tree.unmount()));

describe('the list over the keyboard', () => {
  it('ends where the keyboard begins, and has its room back afterwards', () => {
    open(true);
    say('keyboardDidShow', 500);
    expect(room()).toBe(200);
    say('keyboardWillHide');
    expect(room()).toBe(0);
    say('keyboardDidShow', 460);
    expect(room()).toBe(240);
    say('keyboardDidHide');
    expect(room()).toBe(0);
  });

  it('gives nothing where the app has made the room, or the keyboard is lower', () => {
    box = { height: 400, y: 100 };
    open(true);
    say('keyboardDidShow', 500);
    expect(room()).toBe(0);
    say('keyboardDidShow', 700);
    expect(room()).toBe(0);
  });

  it('leaves the map as it is, and gives the room back when the list closes', () => {
    open(false);
    expect(keyboard.heard.size).toBe(0);
    act(() => tree.update(picker(true)));
    say('keyboardDidShow', 500);
    expect(room()).toBe(200);
    act(() => tree.update(picker(false)));
    expect(room()).toBe(0);
    expect(keyboard.heard.size).toBe(0);
  });
});
