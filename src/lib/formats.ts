export const formatNames = [
  'Classic Constructed',
  'Blitz',
  'Commoner',
  'Living Legend',
  'Silver Age',
] as const;

export type FormatName = (typeof formatNames)[number];
