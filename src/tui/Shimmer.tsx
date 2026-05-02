import React, { useEffect, useState } from 'react';
import { Text } from 'ink';
import { SHIMMER } from './styles.ts';

const FRAME_MS = 110;

export function useShimmerFrame(): number {
  const [frame, setFrame] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setFrame((f) => f + 1), FRAME_MS);
    return () => clearInterval(t);
  }, []);
  return frame;
}

function pickColor(distance: number): string {
  const i = Math.max(0, SHIMMER.length - 1 - Math.round(distance));
  return SHIMMER[i] ?? SHIMMER[0]!;
}

type Props = {
  text: string;
  frame: number;
  bold?: boolean;
  trail?: number;
};

export function ShimmerText({ text, frame, bold = true, trail = 5 }: Props) {
  const chars = [...text];
  const period = chars.length + trail * 2;
  const head = (frame % period) - trail;

  return (
    <>
      {chars.map((ch, i) => {
        const dist = Math.abs(i - head);
        return (
          <Text key={i} color={pickColor(dist)} bold={bold}>
            {ch}
          </Text>
        );
      })}
    </>
  );
}
