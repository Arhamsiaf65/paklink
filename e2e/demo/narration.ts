/**
 * Every line spoken (and captioned) in the demo video, in order. The voice-over is generated
 * from this file before recording, so each step can hold the screen until its line finishes.
 */
export const NARRATION = {
  intro1: "This is PakLink: QR parking stickers that let anyone reach a car's owner without ever seeing their phone number.",
  intro2: "It is also a complete event parking platform. Let's walk through every flow, end to end.",

  landing1: "The public site explains the idea. Put a PakLink sticker on your car, and anyone who needs you can scan it.",
  landing2: "The pricing page lists the sticker plans in rupees, from five hundred rupees for a single sticker to a four-thousand-rupee family pack.",

  signup1: "A driver signs up with their name, phone number and a password.",
  signup2: "PakLink texts a one-time code to verify the number. Once it is confirmed, the driver is signed straight in.",
  dash1: "Every driver gets a dashboard: vehicles, stickers, recent scans, and anything that needs attention. Ali has just joined, so it suggests adding his car first.",

  asset1: "On the My Vehicles page, Ali adds his car: a nickname, the number plate, make and model.",
  asset2: "Each vehicle has its own privacy switches: whether strangers can send anonymous messages, or request a masked call.",

  order1: "Next, the driver orders a sticker. Cards are paid through Stripe; here we choose cash on delivery.",
  order2: "The order now waits for payment. No sticker is issued until it is paid.",

  admin1: "PakLink staff work in a separate admin panel, with its own sign-in.",
  adminDash: "Its home page shows the day at a glance: orders, money received in rupees, new drivers, and everything waiting for review.",
  admin2: "When the courier collects the cash, staff confirm the order. That is what issues the sticker.",

  sticker1: "Back in the driver's account, the sticker has arrived. The driver activates it...",
  sticker2: "...and links it to their car. The QR code on the sticker now points to this vehicle.",

  scan1: "Now a stranger finds the car blocking their gate. They scan the sticker with their phone camera. No app, no account.",
  scan2: "They pick the problem, add a short note, and send an anonymous message.",
  scan3: "A private chat opens. Neither side ever sees the other's phone number.",

  owner1: "The owner gets an SMS, and a push notification if enabled, with a private link to this conversation.",
  owner2: "They reply right away...",
  owner3: "...and the stranger sees the answer in real time.",
  dash2: "Back on Ali's dashboard, the scan appears in his recent activity, and the conversation is one tap away.",

  event1: "PakLink also runs parking for events. An organizer registers an event with its time and payment method, and draws the parking exactly as the space is, with as many cars in each row as fit.",
  event2: "The price is calculated automatically from the duration and the number of parking spaces drawn.",
  event3: "Cash-paid events are approved by PakLink staff. Card-paid events are confirmed by Stripe on their own.",
  event4: "Approved events go live automatically at their start time. The command center shows how many spaces are taken, how many cars have come and gone, open incidents, and what needs attention.",
  event5: "Nobody has to register their car beforehand. The parking page shows every space, numbered like A-1-01, and the gate hands them out as cars arrive.",
  event6: "At the gate, staff don't even need to type the plate. They simply photograph the arriving car's number plate.",
  ocr1: "PakLink's plate recognition service reads the number from the photo. This is a new car, so security enters the driver's phone number.",
  ocr2: "A code is texted to the driver. They read it out, so the organizer can always reach them, and the car is given the first free space automatically.",
  // Recorded only when real footage is provided; real3 is rewritten with the measured score.
  real1: "Before trusting it at a real gate, the team tested plate recognition on genuine street footage, not just clean test images.",
  real2: "Every sampled frame goes through the same service the gate uses. Each plate it finds is boxed and read, while shop signs and other text are ignored.",
  real3: "Against the plates the team checked by eye, it read most of them correctly.",
  event7: "Anyone at the venue can scan the event's QR code to report a problem with a parked car, again anonymously. They only need the plate or the number painted on the space.",
  event8: "PakLink classifies the urgency and alerts the driver immediately.",
  event9: "Organizers and security staff see every incident as it arrives...",
  event10: "...and resolve it with notes once it has been handled.",
  event11: "The command center refreshes itself: the plate-scanned entry, the resolved incident, and a plain-language summary.",
  event12: "Organizers can also add gatekeepers and security staff, each with only the access their role needs.",

  admin3: "Finally, back on the admin home page, the day's numbers have moved: Ali's paid order, his approved event, and today's new drivers.",
  outro: "That's PakLink: anonymous, instant contact for every parked car, and calm, well-run parking at every event. Thank you for watching.",
} as const;

export type NarrationId = keyof typeof NARRATION;

export const CHAPTERS = {
  intro: "PakLink",
  site: "1 · Public site",
  signup: "2 · Driver sign-up",
  assets: "3 · Vehicles",
  order: "4 · Ordering stickers",
  admin: "5 · Admin panel",
  stickers: "6 · Activating a sticker",
  scan: "7 · A stranger scans the QR",
  owner: "8 · The owner replies",
  events: "9 · Event parking",
  gate: "10 · Gate check-in with plate recognition",
  realFootage: "10 · Plate recognition on real street footage",
  platform: "11 · Platform overview",
  outro: "PakLink",
} as const;
