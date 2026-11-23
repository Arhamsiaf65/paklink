import { z } from "zod";

/** A position shared by a scanner's phone. Validated so nothing but real coordinates is stored or put in a link. */
export const coordinatesSchema = z.object({
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
});

export type Coordinates = z.infer<typeof coordinatesSchema>;

/** Link that opens the position in Google Maps, for texts and chat. */
export const mapsLink = ({ latitude, longitude }: Coordinates): string =>
    `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`;
