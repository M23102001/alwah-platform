import { useEffect, useRef, useState } from 'react';
import type { Path } from '@moq/net';
import type { Member, Remote } from '@moq/room';

type Writable<T> = { set(value: T): void };

function write<T>(getter: unknown, value: T) {
  // `Readonlys` collapses every input to a `Getter` for callers, but the object it hands back is
  // the same Signal the component owns, so the room can still write it.
  try {
    (getter as Writable<T> | undefined)?.set(value);
  } catch {
    // Not a signal in this build; the default stands.
  }
}

/**
 * Chrome creates an AudioContext suspended unless it happens during a user gesture, and the room
 * joins after an `await`, so the first remote's speaker context starts silent. This resumes every
 * context it can see on the first gesture and reports when one is still blocked so the room can
 * offer a button.
 */
export function useRemoteAudio(remotes: Map<Path.Valid, Remote>) {
  const [blocked, setBlocked] = useState(false);
  const contexts = useRef(new Set<AudioContext>());

  useEffect(() => {
    const stops: Array<() => void> = [];

    const resumeAll = () => {
      contexts.current.forEach((context) => {
        if (context.state === 'suspended') void context.resume().catch(() => undefined);
      });
      window.setTimeout(() => {
        setBlocked([...contexts.current].some((context) => context.state === 'suspended'));
      }, 250);
    };

    const watch = (member: Member | undefined) => {
      if (!member) return;
      const player = member.player;
      write(player.in.audio.volume, 1);
      write(player.in.audio.muted, false);

      const adopt = (context: AudioContext | undefined) => {
        if (!context) return;
        contexts.current.add(context);
        if (context.state === 'suspended') void context.resume().catch(() => undefined);
        setBlocked(context.state === 'suspended');
      };
      adopt(player.audio.out.context.peek());
      stops.push(player.audio.out.context.subscribe(adopt));
    };

    for (const [, remote] of remotes) {
      watch(remote.out.camera.peek());
      stops.push(remote.out.camera.subscribe(watch));
    }

    window.addEventListener('pointerdown', resumeAll);
    window.addEventListener('keydown', resumeAll);
    return () => {
      stops.forEach((stop) => stop());
      window.removeEventListener('pointerdown', resumeAll);
      window.removeEventListener('keydown', resumeAll);
    };
  }, [remotes]);

  const resume = () => {
    contexts.current.forEach((context) => {
      if (context.state === 'suspended') void context.resume().catch(() => undefined);
    });
    setBlocked(false);
  };

  return { blocked, resume };
}

/**
 * A decode that fails leaves the canvas a flat green: every pixel the same mid-green. A camera
 * pointed at a green wall is green too, but never flat, so the variance separates the two and
 * keeps this from firing on a real picture.
 */
export function isFlatGreen(source: HTMLVideoElement | HTMLCanvasElement | null): boolean {
  if (!source) return false;
  const probe = document.createElement('canvas');
  probe.width = 24;
  probe.height = 14;
  const context = probe.getContext('2d', { willReadFrequently: true });
  if (!context) return false;
  try {
    context.drawImage(source, 0, 0, probe.width, probe.height);
  } catch {
    return false;
  }
  let count = 0;
  let red = 0;
  let green = 0;
  let blue = 0;
  let greenSquares = 0;
  const { data } = context.getImageData(0, 0, probe.width, probe.height);
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i] ?? 0;
    const g = data[i + 1] ?? 0;
    const b = data[i + 2] ?? 0;
    red += r;
    green += g;
    blue += b;
    greenSquares += g * g;
    count++;
  }
  if (count === 0) return false;
  const meanGreen = green / count;
  const variance = greenSquares / count - meanGreen * meanGreen;
  return meanGreen > 90 && red / count < 50 && blue / count < 50 && variance < 40;
}
