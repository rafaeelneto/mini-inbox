export type SmsEncoding = 'GSM-7' | 'UCS-2';

export interface SegmentInfo {
  encoding: SmsEncoding;
  segments: number;
  units: number;
  perSegment: number;
  remaining: number;
  nonGsmChars: string[];
}

const GSM7_BASIC = new Set([
  ...('@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !"#¤%&\'()*+,-./0123456789:;<=>?' +
    '¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà'),
]);
const GSM7_EXTENDED = new Set([...'\f^{}\\[~]|€']); // escape + char = 2 septets

const LIMITS = {
  'GSM-7': { single: 160, multi: 153 },
  'UCS-2': { single: 70, multi: 67 },
} as const;

export function countSegments(text: string): SegmentInfo {
  const chars = [...text];
  const nonGsmChars = [...new Set(chars.filter((c) => !GSM7_BASIC.has(c) && !GSM7_EXTENDED.has(c)))];
  const encoding: SmsEncoding = nonGsmChars.length > 0 ? 'UCS-2' : 'GSM-7';

  const costs = chars.map((c) => (encoding === 'GSM-7' ? (GSM7_EXTENDED.has(c) ? 2 : 1) : c.length));
  const units = costs.reduce((sum, cost) => sum + cost, 0);
  const { single, multi } = LIMITS[encoding];

  if (units <= single) {
    return {
      encoding,
      segments: units === 0 ? 0 : 1,
      units,
      perSegment: single,
      remaining: single - units,
      nonGsmChars,
    };
  }

  let segments = 1;
  let used = 0;
  for (const cost of costs) {
    if (used + cost > multi) {
      segments++;
      used = 0;
    }
    used += cost;
  }
  return { encoding, segments, units, perSegment: multi, remaining: multi - used, nonGsmChars };
}
