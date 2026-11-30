"use client";

import { useCallback, useState } from "react";
import { useEventVehicles, useExitGate } from "@/hooks/use-event-vehicles";
import type { PlateScanResult } from "@/services/event-vehicle.service";
import type { EventVehicle } from "@/types/event-vehicle";

/** Same normalisation as the backend's plateKeyOf: "lea-4729" and "LEA 4729" are one plate. */
export const plateKey = (plate: string) => plate.toUpperCase().replace(/[^A-Z0-9]/g, "");

/** Pure: the car with this plate that is parked at the event right now, if any. */
export function findCarInside(vehicles: readonly EventVehicle[], plate: string): EventVehicle | null {
  const key = plateKey(plate);
  if (!key) return null;
  return vehicles.find((vehicle) => vehicle.entryStatus === "ENTERED" && plateKey(vehicle.plateNumber) === key) ?? null;
}

export type ExitStep =
  | { name: "idle" }
  | { name: "inside"; vehicle: EventVehicle }
  | { name: "not-inside"; plate: string }
  | { name: "exited"; vehicle: EventVehicle };

/**
 * The exit desk of a security guard: read or type a plate, find the car among those parked, and mark it out.
 * It never admits a car; an unknown plate is simply reported as not parked here.
 */
export function useExitDesk(eventId: string) {
  const vehicles = useEventVehicles(eventId);
  const exitGate = useExitGate(eventId);
  const [step, setStep] = useState<ExitStep>({ name: "idle" });

  const showPlate = useCallback(
    (plate: string) => {
      const car = findCarInside(vehicles.data ?? [], plate);
      setStep(car ? { name: "inside", vehicle: car } : { name: "not-inside", plate: plate.trim().toUpperCase() });
    },
    [vehicles.data],
  );

  /** A camera or photo read: the server already says whether the car is parked, so trust that answer first. */
  const showScan = useCallback(
    (plate: string, scan: Pick<PlateScanResult, "state" | "vehicle">) => {
      if (scan.state === "parked" && scan.vehicle) setStep({ name: "inside", vehicle: scan.vehicle });
      else showPlate(plate);
    },
    [showPlate],
  );

  const markExit = useCallback(async () => {
    if (step.name !== "inside") return;
    const left = await exitGate.mutateAsync(step.vehicle.id).catch(() => null);
    if (left) setStep({ name: "exited", vehicle: left });
  }, [exitGate, step]);

  const reset = useCallback(() => setStep({ name: "idle" }), []);

  return {
    step,
    showPlate,
    showScan,
    markExit,
    reset,
    isExiting: exitGate.isPending,
    carsInside: (vehicles.data ?? []).filter((vehicle) => vehicle.entryStatus === "ENTERED").length,
    isLoadingCars: vehicles.isLoading,
  };
}
