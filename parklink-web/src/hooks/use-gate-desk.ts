"use client";

import { useCallback, useEffect, useState } from "react";
import { useConfirmGateEntry, useExitGate, useOverrideGateEntry, useRequestGateEntry } from "@/hooks/use-event-vehicles";
import type { RecognisedVia } from "@/services/event-vehicle.service";
import type { EventVehicle } from "@/types/event-vehicle";

/** After a car is parked its space stays on screen long enough for security to say it, then the desk clears. */
const ADMITTED_SCREEN_MS = 6000;

/** Where the gate desk is with the car in front of it. */
export type DeskStep =
  | { name: "idle" }
  | { name: "checking"; plateNumber: string }
  | { name: "phone"; plateNumber: string }
  | { name: "code"; plateNumber: string; phoneNumber: string; rememberDriver: boolean; entryId: string; maskedPhone: string }
  | { name: "recognised"; plateNumber: string; entryId: string; maskedPhone: string; via: RecognisedVia }
  | { name: "inside"; vehicle: EventVehicle }
  | { name: "admitted"; vehicle: EventVehicle };

/**
 * The gate desk: one car at a time. A plate comes in (camera, photo or typed), the desk asks the server
 * what to do (recognised car: one tap; unknown car: driver's number, then the code they received),
 * and ends with the car's parking space on screen. A car that is already inside offers "Mark exit".
 */
export function useGateDesk(eventId: string) {
  const [step, setStep] = useState<DeskStep>({ name: "idle" });
  const request = useRequestGateEntry(eventId);
  const confirm = useConfirmGateEntry(eventId);
  const exit = useExitGate(eventId);
  const override = useOverrideGateEntry(eventId);

  const reset = useCallback(() => setStep({ name: "idle" }), []);

  useEffect(() => {
    if (step.name !== "admitted") return;
    const timer = setTimeout(reset, ADMITTED_SCREEN_MS);
    return () => clearTimeout(timer);
  }, [step, reset]);

  /** A plate is in front of the gate. Ignored while another car is being handled. */
  const startWithPlate = useCallback(
    async (plateNumber: string) => {
      if (step.name !== "idle") return;
      setStep({ name: "checking", plateNumber });
      try {
        const outcome = await request.mutateAsync({ plateNumber });
        if (outcome.status === "recognised") {
          setStep({ name: "recognised", plateNumber, entryId: outcome.entryId, maskedPhone: outcome.maskedPhone, via: outcome.via });
        } else {
          setStep({ name: "phone", plateNumber });
        }
      } catch {
        // useRequestGateEntry already told security why (e.g. "already inside, parked at A-1-01", "parking is full").
        setStep({ name: "idle" });
      }
    },
    [step.name, request],
  );

  const showInside = useCallback(
    (vehicle: EventVehicle) => {
      if (step.name === "idle") setStep({ name: "inside", vehicle });
    },
    [step.name],
  );

  const sendCode = useCallback(
    async (phoneNumber: string, rememberDriver: boolean) => {
      if (step.name !== "phone" && step.name !== "code") return;
      const { plateNumber } = step;
      try {
        const outcome = await request.mutateAsync({ plateNumber, eventPhone: phoneNumber, rememberDriver });
        if (outcome.status === "code_sent") {
          setStep({ name: "code", plateNumber, phoneNumber, rememberDriver, entryId: outcome.entryId, maskedPhone: outcome.maskedPhone });
        }
      } catch {
        // The toast explains it (e.g. wait before asking for another code); the desk stays where it is.
      }
    },
    [step, request],
  );

  const submitCode = useCallback(
    async (code: string) => {
      if (step.name !== "code") return;
      try {
        setStep({ name: "admitted", vehicle: await confirm.mutateAsync({ entryId: step.entryId, code }) });
      } catch {
        // Wrong or expired code: the toast says so and the code box stays for another try.
      }
    },
    [step, confirm],
  );

  const admitRecognised = useCallback(async () => {
    if (step.name !== "recognised") return;
    try {
      setStep({ name: "admitted", vehicle: await confirm.mutateAsync({ entryId: step.entryId }) });
    } catch {
      setStep({ name: "idle" });
    }
  }, [step, confirm]);

  /** Organiser only: let the car in without a code (e.g. the SMS gateway is down). The reason stays on the record. */
  const admitWithoutCode = useCallback(
    async (reason: string) => {
      if (step.name !== "phone" && step.name !== "code") return;
      const phoneNumber = step.name === "code" ? step.phoneNumber : undefined;
      try {
        const vehicle = await override.mutateAsync({ plateNumber: step.plateNumber, eventPhone: phoneNumber, reason });
        setStep({ name: "admitted", vehicle });
      } catch {
        // The toast says why (only the organiser may do this, or the parking is full); the desk stays put.
      }
    },
    [step, override],
  );

  const markExit = useCallback(async () => {
    if (step.name !== "inside") return;
    try {
      await exit.mutateAsync(step.vehicle.id);
      reset();
    } catch {
      // The toast explains it; security can try again.
    }
  }, [step, exit, reset]);

  return {
    step,
    isBusy: request.isPending || confirm.isPending || exit.isPending || override.isPending,
    startWithPlate,
    showInside,
    sendCode,
    submitCode,
    admitRecognised,
    admitWithoutCode,
    markExit,
    reset,
  };
}
