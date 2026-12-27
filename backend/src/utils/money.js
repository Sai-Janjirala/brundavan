export const round2 = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100;

export const toPaise = (amount) => Math.round(Number(amount) * 100);

export const fromPaise = (paise) => Math.round(Number(paise)) / 100;
