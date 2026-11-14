const rupees = new Intl.NumberFormat("en-PK", { maximumFractionDigits: 0 });

/** Prices are whole Pakistani rupees, as stored by the backend (be/src/config/pricing.ts). */
export const formatRupees = (amount: number) => `Rs ${rupees.format(amount)}`;
