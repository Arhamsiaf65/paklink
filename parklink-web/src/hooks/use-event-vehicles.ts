"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getApiErrorMessage } from "@/lib/api-error";
import { notify } from "@/lib/notify";
import {
  confirmGateEntry,
  exitGate,
  fetchEventVehicles,
  fetchParking,
  overrideGateEntry,
  registerEventVehicle,
  requestGateEntry,
  saveParkingLayout,
  scanPlateFrame,
  scanPlatePhoto,
  type EntryRequest,
  type NewEventVehicle,
} from "@/services/event-vehicle.service";
import type { ParkingAreaDraft } from "@/types/parking";

const vehiclesKey = (eventId: string) => ["events", eventId, "vehicles"] as const;
/** The overview counts registrations and entries, so it refreshes alongside the list. */
const dashboardKey = (eventId: string) => ["events", eventId, "dashboard"] as const;
const PARKING_REFRESH_MS = 10_000;
export const parkingKey = (eventId: string) => ["events", eventId, "parking"] as const;

export function useEventVehicles(eventId: string) {
  return useQuery({ queryKey: vehiclesKey(eventId), queryFn: () => fetchEventVehicles(eventId), enabled: Boolean(eventId) });
}

export function useRegisterEventVehicle(eventId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (vehicle: NewEventVehicle) => registerEventVehicle(eventId, vehicle),
    onSuccess: () => {
      notify.success("Vehicle registered successfully");
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: vehiclesKey(eventId) }),
        queryClient.invalidateQueries({ queryKey: dashboardKey(eventId) }),
      ]);
    },
    onError: (error) => notify.error(getApiErrorMessage(error, "Failed to register vehicle")),
  });
}

/** Everything on screen that depends on who is parked where. */
const refreshParking = (queryClient: ReturnType<typeof useQueryClient>, eventId: string) =>
  Promise.all([
    queryClient.invalidateQueries({ queryKey: vehiclesKey(eventId) }),
    queryClient.invalidateQueries({ queryKey: dashboardKey(eventId) }),
    queryClient.invalidateQueries({ queryKey: parkingKey(eventId) }),
  ]);

/** Asks to admit a car: sends the driver a code, or recognises the car. The gate desk shows the outcome, so no toast. */
export function useRequestGateEntry(eventId: string) {
  return useMutation({
    mutationFn: (request: EntryRequest) => requestGateEntry(eventId, request),
    onError: (error) => notify.error(getApiErrorMessage(error, "Could not start the entry.")),
  });
}

export function useConfirmGateEntry(eventId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ entryId, code }: { entryId: string; code?: string }) => confirmGateEntry(eventId, entryId, code),
    onSuccess: () => refreshParking(queryClient, eventId),
    onError: (error) => notify.error(getApiErrorMessage(error, "Could not admit the car.")),
  });
}

export function useOverrideGateEntry(eventId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { plateNumber: string; eventPhone?: string; reason: string }) => overrideGateEntry(eventId, input),
    onSuccess: () => refreshParking(queryClient, eventId),
    onError: (error) => notify.error(getApiErrorMessage(error, "Could not admit the car.")),
  });
}

/** The live parking map; refreshed every few seconds so two gates see the same picture. */
export function useParking(eventId: string) {
  return useQuery({ queryKey: parkingKey(eventId), queryFn: () => fetchParking(eventId), enabled: Boolean(eventId), refetchInterval: PARKING_REFRESH_MS });
}

export function useSaveParkingLayout(eventId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (areas: ParkingAreaDraft[]) => saveParkingLayout(eventId, areas),
    onSuccess: () => {
      notify.success("Parking layout saved.");
      // Capacity and price may have changed too.
      return Promise.all([refreshParking(queryClient, eventId), queryClient.invalidateQueries({ queryKey: ["events"] })]);
    },
    onError: (error) => notify.error(getApiErrorMessage(error, "Could not save the parking layout.")),
  });
}

export function useExitGate(eventId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (visitId: string) => exitGate(eventId, visitId),
    onSuccess: () => {
      notify.success("Car marked as exited. Its space is free.");
      return refreshParking(queryClient, eventId);
    },
    onError: (error) => notify.error(getApiErrorMessage(error, "Could not mark the car as exited.")),
  });
}

/** One frame of the live camera. No toasts: the loop fires about twice a second and shows its own reader state. */
export function useScanPlateFrame(eventId: string) {
  return useMutation({ mutationFn: (frame: File) => scanPlateFrame(eventId, frame) });
}

export function useScanPlate(eventId: string) {
  return useMutation({
    mutationFn: (photo: File) => scanPlatePhoto(eventId, photo),
    onError: (error) => notify.error(getApiErrorMessage(error, "Plate scan failed.")),
  });
}
