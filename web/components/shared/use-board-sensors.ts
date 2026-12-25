import { MouseSensor, TouchSensor, useSensor, useSensors } from "@dnd-kit/core";

export const BOARD_CARD_TOUCH = "touch-manipulation select-none [-webkit-touch-callout:none]";

export function useBoardSensors() {
  return useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 300, tolerance: 8 } })
  );
}
