/** One car's visit to an event, as returned by the event gate/vehicle endpoints. */
export interface EventVehicle {
  id: string;
  /** Only VIPs the organiser pre-registered have a code. */
  vehicleCode: string | null;
  plateNumber: string;
  eventPhone: string | null;
  source: "WALK_IN" | "VIP_PRE_REGISTERED" | "SELF_REGISTERED";
  registrationStatus: string;
  entryStatus: "EXPECTED" | "ENTERED" | "EXITED";
  entryTime: string | null;
  exitTime: string | null;
  /** Set when the driver's number was confirmed with a code; null for organiser overrides. */
  contactVerifiedAt: string | null;
  overrideReason: string | null;
  /** The parking space the car holds now; null once it has left. */
  slot: { label: string } | null;
  createdAt: string;
}
