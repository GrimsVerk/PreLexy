// Everything that looks painted: tin glaze, cobalt brush, the little pictures, gold lustre, the cloth.
// Pictures are lists of strokes on a 100 x 100 sheet: ['line', path, width] or ['wash', path, strength].

export const INK = { deep: '#0f2263', cobalt: '#1f3f9e', wash: '#4a6fc4', glaze: '#eef0ea', gold: '#e2b04a', night: '#0a1230' };

const PICTURES = {
  tijd: [
    ['wash', 'M36 24 Q35 42 49 50 L51 50 Q65 42 64 24 Z', 0.2], ['wash', 'M49 50 Q35 58 36 78 L64 78 Q65 58 51 50 Z', 0.2],
    ['wash', 'M40 38 Q45 46 50 50 Q55 46 60 38 Q50 34 40 38 Z', 0.75], ['wash', 'M38 78 Q42 66 50 63 Q58 66 62 78 Z', 0.8],
    ['line', 'M31 20 L69 20', 5], ['line', 'M31 82 L69 82', 5], ['line', 'M33 25 L67 25', 1.6], ['line', 'M33 77 L67 77', 1.6],
    ['line', 'M36 25 Q35 42 49 50 Q35 59 36 77', 2], ['line', 'M64 25 Q65 42 51 50 Q65 59 64 77', 2], ['line', 'M50 50 L50 66', 1],
    ['wash', 'M30 46 Q14 28 4 30 Q8 50 28 58 Z', 0.35], ['wash', 'M70 46 Q86 28 96 30 Q92 50 72 58 Z', 0.35],
    ['line', 'M31 46 Q16 28 4 30 Q7 38 14 40', 2.2], ['line', 'M9 39 Q14 47 20 47', 1.8], ['line', 'M15 47 Q21 54 29 56', 1.8], ['line', 'M30 50 Q20 42 12 35', 1.1],
    ['line', 'M69 46 Q84 28 96 30 Q93 38 86 40', 2.2], ['line', 'M91 39 Q86 47 80 47', 1.8], ['line', 'M85 47 Q79 54 71 56', 1.8], ['line', 'M70 50 Q80 42 88 35', 1.1],
  ],
  weg: [
    ['wash', 'M18 62 Q22 78 34 80 L70 80 Q82 76 86 58 Q50 70 18 62 Z', 0.75], ['wash', 'M34 24 Q46 32 34 46 L52 46 Q60 32 50 24 Z', 0.22],
    ['wash', 'M30 48 Q44 54 30 63 L54 64 Q64 54 54 48 Z', 0.3], ['wash', 'M62 32 Q74 42 64 58 L80 56 Q84 42 74 32 Z', 0.25],
    ['line', 'M18 62 Q50 71 86 57 Q83 76 70 80 L34 80 Q22 77 18 62', 2.2], ['line', 'M24 68 Q50 76 82 65', 1],
    ['line', 'M44 66 L43 12', 2], ['line', 'M68 64 L68 22', 1.8], ['line', 'M20 62 L6 50', 1.8],
    ['line', 'M34 24 L51 24 Q60 34 52 46 L33 46 Q44 34 34 24', 1.6], ['line', 'M30 48 L55 48 Q64 56 54 64 M30 48 Q42 56 29 62', 1.6],
    ['line', 'M61 32 L75 32 Q84 44 80 56 M61 32 Q72 44 63 57', 1.6], ['line', 'M43 12 Q52 8 60 13 Q52 14 44 17', 2.4], ['line', 'M68 22 Q75 18 82 22', 2],
    ['line', 'M6 86 Q16 80 26 86 T46 86 T66 86 T94 85', 2], ['line', 'M14 93 Q24 88 34 93 T56 93 T78 92', 1.4], ['line', 'M10 24 Q14 19 17 24 Q20 19 25 23', 1.3], ['line', 'M84 10 Q87 7 90 10 Q93 7 96 9', 1.1],
  ],
  hoofd: [
    ['wash', 'M30 26 Q26 60 36 80 Q50 90 64 80 Q74 60 70 26 Q50 16 30 26 Z', 0.28], ['wash', 'M30 44 Q20 60 34 80 Q42 66 36 46 Z', 0.65], ['wash', 'M70 44 Q80 60 66 80 Q58 66 64 46 Z', 0.65],
    ['line', 'M27 12 Q30 22 40 23 Q50 25 60 23 Q70 22 73 12', 2.6], ['line', 'M28 14 Q22 40 26 56 Q30 78 44 85', 2.4], ['line', 'M72 14 Q78 40 74 56 Q70 78 56 85', 2.4],
    ['line', 'M40 26 A9.5 9.5 0 1 0 40.1 26', 2], ['line', 'M60 26 A9.5 9.5 0 1 0 60.1 26', 2],
    ['dot', 'M40 36', 4.4], ['dot', 'M60 36', 4.4], ['line', 'M47 42 L50 50 L53 42', 2.6],
    ['line', 'M36 46 Q42 64 34 80', 1.5], ['line', 'M64 46 Q58 64 66 80', 1.5],
    ['line', 'M44 56 Q47 60 50 56 Q53 60 56 56', 1.4], ['line', 'M43 64 Q46 68 50 64 Q54 68 57 64', 1.4], ['line', 'M44 72 Q47 76 50 72 Q53 76 56 72', 1.4],
    ['line', 'M44 85 L42 91 M47 86 L47 92 M53 86 L53 92 M56 85 L58 91', 1.8], ['line', 'M12 92 Q34 88 50 92 T90 90', 3], ['line', 'M80 90 Q88 80 84 72 M84 81 Q91 79 93 73', 1.4],
  ],
  hart: [
    ['wash', 'M50 88 Q16 62 20 42 Q24 28 38 31 Q47 33 50 42 Q53 33 62 31 Q76 28 80 42 Q84 62 50 88 Z', 0.6],
    ['clear', 'M30 44 Q31 36 38 37 Q32 42 33 52 Z', 1],
    ['line', 'M50 88 Q16 62 20 42 Q24 28 38 31 Q47 33 50 42 Q53 33 62 31 Q76 28 80 42 Q84 62 50 88', 2.8],
    ['wash', 'M42 31 Q38 18 47 6 Q48 16 54 10 Q62 20 57 31 Q53 34 50 40 Q47 34 42 31 Z', 0.28],
    ['line', 'M42 30 Q37 18 47 5 Q48 14 54 9 Q63 20 58 30', 1.8], ['line', 'M49 34 Q46 24 51 17 Q55 25 51 34', 1.4],
    ['line', 'M5 72 L28 62 M70 45 L94 34', 2.4], ['line', 'M94 34 L84 33 M94 34 L88 42', 2], ['line', 'M5 72 L6 64 M5 72 L13 75 M10 70 L11 62 M10 70 L18 73', 1.4],
    ['line', 'M44 62 Q54 66 60 56', 1], ['line', 'M40 68 Q52 75 64 62', 1],
  ],
  thuis: [
    ['wash', 'M26 84 L26 44 L33 44 L33 34 L40 34 L40 24 L46 24 L46 15 L56 15 L56 24 L62 24 L62 34 L69 34 L69 44 L76 44 L76 84 Z', 0.26],
    ['wash', 'M45 84 L45 66 Q51 60 57 66 L57 84 Z', 0.85], ['wash', 'M32 52 L42 52 L42 63 L32 63 Z', 0.65], ['wash', 'M60 52 L70 52 L70 63 L60 63 Z', 0.65], ['wash', 'M46 34 L56 34 L56 46 L46 46 Z', 0.65],
    ['line', 'M26 84 L26 44 L33 44 L33 34 L40 34 L40 24 L46 24 L46 15 L56 15 L56 24 L62 24 L62 34 L69 34 L69 44 L76 44 L76 84', 2.3],
    ['line', 'M32 52 L42 52 L42 63 L32 63 L32 52 M37 52 L37 63', 1.2], ['line', 'M60 52 L70 52 L70 63 L60 63 L60 52 M65 52 L65 63', 1.2], ['line', 'M46 34 L56 34 L56 46 L46 46 L46 34 M51 34 L51 46 M46 40 L56 40', 1.2],
    ['line', 'M45 84 L45 66 Q51 60 57 66 L57 84', 1.8], ['line', 'M28 49 L74 49', 1], ['line', 'M62 24 L66 24 L66 12 L62 12 L62 22', 1.4], ['line', 'M65 9 Q61 5 67 3 Q74 1 70 -3', 1.3],
    ['wash', 'M8 62 Q3 50 11 45 Q12 36 18 44 Q25 48 19 58 Q17 66 8 62 Z', 0.5], ['line', 'M13 84 L13 56 M13 66 L18 60', 1.8],
    ['line', 'M4 85 Q30 82 52 85 T96 84', 2.6], ['line', 'M12 92 Q22 89 32 92 M44 93 Q56 90 66 93 M76 91 Q84 89 92 91', 1.3],
  ],
  zaken: [
    ['wash', 'M37 84 L43 42 L59 42 L65 84 Z', 0.42], ['wash', 'M41 42 Q51 28 61 42 Z', 0.85], ['wash', 'M47 84 L47 73 Q51 69 55 73 L55 84 Z', 0.9],
    ['line', 'M37 84 L43 42 L59 42 L65 84', 2.3], ['line', 'M41 42 Q51 28 61 42 L41 42', 2], ['line', 'M31 64 L71 64 M34 64 L40 70 M68 64 L62 70', 1.8], ['line', 'M46 52 L52 52 L52 58 L46 58 L46 52', 1.1],
    ['line', 'M51 38 L18 8', 2.4], ['line', 'M51 38 L82 4', 2.4], ['line', 'M51 38 L86 68', 2.4], ['line', 'M51 38 L16 70', 2.4],
    ['wash', 'M45 33 L18 8 L11 16 L39 40 Z', 0.3], ['wash', 'M57 32 L82 4 L90 11 L64 38 Z', 0.3], ['wash', 'M57 43 L86 68 L79 76 L51 50 Z', 0.3], ['wash', 'M45 43 L16 70 L9 62 L38 36 Z', 0.3],
    ['line', 'M18 8 L11 16 L39 40 M25 15 L19 22 M32 21 L26 28 M39 27 L32 34', 1.1], ['line', 'M82 4 L90 11 L64 38 M75 11 L83 19 M69 18 L77 26 M63 25 L70 32', 1.1],
    ['line', 'M86 68 L79 76 L51 50 M79 62 L72 69 M72 56 L65 63 M65 50 L58 57', 1.1], ['line', 'M16 70 L9 62 L38 36 M23 64 L16 56 M30 57 L23 49 M37 51 L30 43', 1.1], ['dot', 'M51 38', 5],
    ['line', 'M6 86 Q28 82 50 86 T95 85', 3], ['line', 'M78 84 Q76 76 80 72 M82 84 Q84 77 88 75 M86 84 Q90 80 94 80', 1.3], ['line', 'M16 93 Q30 89 44 93 T74 92', 1.3],
  ],
  maat: [
    ['wash', 'M10 56 Q24 74 38 56 Z', 0.7], ['wash', 'M62 48 Q76 66 90 48 Z', 0.7], ['wash', 'M38 88 Q50 76 62 88 Z', 0.7],
    ['line', 'M22 34 Q36 24 50 27 Q64 30 79 25', 3], ['line', 'M50 18 L50 82', 3], ['dot', 'M50 15', 5.5], ['dot', 'M50 28', 4],
    ['line', 'M23 34 L10 56 M23 34 L38 56 M77 26 L62 48 M77 26 L90 48', 1.1], ['line', 'M8 56 L40 56 M10 56 Q24 74 38 56', 2.1], ['line', 'M60 48 L92 48 M62 48 Q76 66 90 48', 2.1],
    ['line', 'M36 88 L64 88 M38 88 Q48 84 50 74 Q52 84 62 88', 2.4], ['wash', 'M17 55 L19 46 L29 46 L31 55 Z', 0.85], ['line', 'M22 45 Q24 40 26 45', 1.6],
    ['line', 'M76 47 Q70 40 76 34 Q82 40 76 47 M70 47 Q66 42 68 38 M82 47 Q86 42 84 38', 1.4], ['line', 'M20 93 Q50 89 80 93', 1.8],
  ],
  doen: [
    ['wash', 'M34 82 Q30 66 22 54 Q18 46 24 45 Q30 46 36 56 L34 26 Q35 19 40 26 L43 48 L45 16 Q48 9 52 16 L53 47 L58 19 Q62 13 65 20 L62 50 L71 32 Q76 28 77 35 Q72 56 66 68 L66 82 Z', 0.26],
    ['line', 'M34 80 Q30 66 22 54 Q18 46 24 45 Q30 46 37 57 L34 27 Q35 18 40 26 L43 48', 2.3], ['line', 'M43 48 L45 16 Q48 9 52 16 L53 47', 2.3], ['line', 'M53 47 L58 19 Q62 12 65 20 L62 50', 2.3], ['line', 'M62 50 L71 32 Q76 27 77 35 Q72 56 66 68 L66 80', 2.3],
    ['line', 'M40 62 Q50 56 62 60', 1.2], ['line', 'M42 72 Q44 62 54 60', 1.2],
    ['wash', 'M28 80 Q50 74 72 80 L74 92 Q50 86 26 92 Z', 0.8], ['line', 'M28 80 Q34 74 38 79 Q44 73 50 78 Q56 73 62 79 Q67 74 72 80 L74 92 Q50 86 26 92 L28 80', 1.9],
    ['line', 'M14 36 L7 32 M17 26 L12 19 M27 17 L25 9 M84 24 L90 19 M87 35 L95 33 M75 14 L78 7', 1.7],
  ],
  tegendeel: [
    ['wash', 'M14 50 Q18 16 52 16 Q74 18 82 36 Q70 30 58 34 Q38 40 30 54 Q24 58 14 50 Z', 0.7], ['wash', 'M86 50 Q82 84 48 84 Q26 82 18 64 Q30 70 42 66 Q62 60 70 46 Q76 42 86 50 Z', 0.2],
    ['line', 'M14 50 Q18 16 52 16 Q74 18 82 36 Q70 30 58 34 Q38 40 30 54 Q22 58 14 50', 2.3], ['line', 'M86 50 Q82 84 48 84 Q26 82 18 64 Q30 70 42 66 Q62 60 70 46 Q78 42 86 50', 2.3],
    ['line', 'M82 36 Q92 32 94 22 M82 36 Q80 26 88 16 M88 16 Q94 16 94 22', 2.1], ['line', 'M18 64 Q8 68 6 78 M18 64 Q20 74 12 84 M12 84 Q6 84 6 78', 2.1],
    ['clear', 'M22 45 A2.6 2.6 0 1 0 22.1 45 Z', 1], ['dot', 'M78 53', 3.2], ['line', 'M36 24 Q42 30 40 38 M48 20 Q54 26 52 34 M60 20 Q65 25 63 31', 1.3], ['line', 'M64 76 Q58 70 60 62 M52 80 Q46 74 48 66 M40 80 Q35 75 37 69', 1.3], ['line', 'M46 16 Q54 6 62 17 M54 84 Q46 94 38 83', 1.7],
  ],
  bont: [
    ['wash', 'M50 54 Q34 48 36 26 Q44 32 50 14 Q56 32 64 26 Q66 48 50 54 Z', 0.5], ['wash', 'M36 26 Q28 40 36 48 Q42 54 50 54 Q36 46 36 26 Z', 0.85],
    ['line', 'M50 54 Q32 50 36 24 Q44 32 50 12 Q56 32 64 24 Q68 50 50 54', 2.4], ['line', 'M50 14 Q42 34 50 53 M50 14 Q58 34 50 53', 1.3],
    ['line', 'M50 54 Q49 72 50 92', 2.5], ['wash', 'M50 86 Q30 78 22 56 Q42 62 50 86 Z', 0.55], ['wash', 'M50 86 Q68 80 80 58 Q58 64 50 86 Z', 0.3],
    ['line', 'M50 88 Q30 78 21 55 Q42 62 50 86', 1.9], ['line', 'M50 88 Q70 80 81 57 Q58 64 50 86', 1.9], ['line', 'M26 60 Q38 68 46 80 M76 62 Q64 70 54 80', 1],
    ['line', 'M18 26 Q14 20 19 17 Q24 20 18 26 Q12 28 11 23 M18 26 Q24 30 20 33', 1.3], ['line', 'M82 30 Q88 24 86 19 Q80 20 82 30 Q88 32 91 28', 1.3],
  ],
  bel: [
    ['wash', 'M34 34 Q36 20 50 20 Q64 20 66 34 Q68 58 78 70 L22 70 Q32 58 34 34 Z', 0.5], ['line', 'M34 34 Q36 20 50 20 Q64 20 66 34 Q68 58 78 70 L22 70 Q32 58 34 34', 2.6],
    ['line', 'M18 72 Q50 78 82 72', 4], ['line', 'M33 42 Q50 47 67 42 M32 48 Q50 53 68 48', 1.2], ['dot', 'M50 82', 6.5], ['line', 'M44 20 Q44 8 50 8 Q56 8 56 20', 2.8],
    ['line', 'M12 36 Q6 48 10 60 M4 30 Q-4 48 2 66 M88 36 Q94 48 90 60 M96 30 Q104 48 98 66', 2],
  ],
  // lustre pictures, painted in gold on black Delft
  spin: [
    ['wash', 'M50 42 A17 19 0 1 0 50.1 42 Z', 0.8], ['wash', 'M50 28 A9 9 0 1 0 50.1 28 Z', 0.9], ['line', 'M50 42 A17 19 0 1 0 50.1 42', 2], ['line', 'M50 52 L50 70 M43 58 L57 58 M44 65 L56 65', 2.4],
    ['line', 'M42 38 Q28 32 22 14 M58 38 Q72 32 78 14 M38 46 Q22 42 8 34 M62 46 Q78 42 92 34 M35 58 Q20 60 10 76 M65 58 Q80 60 90 76 M38 72 Q28 78 26 94 M62 72 Q72 78 74 94', 2.6], ['line', 'M50 28 L50 2', 1.1], ['dot', 'M46 33', 2.2], ['dot', 'M54 33', 2.2],
  ],
  os: [
    ['wash', 'M34 36 Q50 28 66 36 L62 66 Q60 86 50 88 Q40 86 38 66 Z', 0.55], ['line', 'M34 36 Q50 28 66 36 L62 66 Q61 86 50 88 Q39 86 38 66 L34 36', 2.4],
    ['line', 'M35 35 Q12 36 10 10 Q18 26 38 27', 3.2], ['line', 'M65 35 Q88 36 90 10 Q82 26 62 27', 3.2], ['line', 'M34 42 Q20 42 16 52 Q28 56 36 48 M66 42 Q80 42 84 52 Q72 56 64 48', 2.1],
    ['dot', 'M42 50', 3.6], ['dot', 'M58 50', 3.6], ['line', 'M40 74 Q50 68 60 74 M44 80 L46 78 M56 80 L54 78', 2], ['line', 'M44 80 Q42 96 50 96 Q58 96 56 80', 2.4], ['line', 'M46 32 Q50 42 54 32 M50 32 L50 44', 1.6],
  ],
  schelp: [
    ['wash', 'M50 84 Q14 66 12 40 Q18 34 24 38 Q24 24 36 28 Q40 14 50 20 Q60 14 64 28 Q76 24 76 38 Q82 34 88 40 Q86 66 50 84 Z', 0.4],
    ['line', 'M50 84 Q14 66 12 40 Q18 34 24 38 Q24 24 36 28 Q40 14 50 20 Q60 14 64 28 Q76 24 76 38 Q82 34 88 40 Q86 66 50 84', 2.6], ['line', 'M50 82 Q28 64 24 38 M50 82 Q36 56 36 28 M50 82 L50 20 M50 82 Q64 56 64 28 M50 82 Q72 64 76 38', 1.9],
    ['line', 'M38 84 Q50 94 62 84 Q56 78 50 84 Q44 78 38 84', 2.2], ['line', 'M22 56 Q50 44 78 56', 1], ['line', 'M30 68 Q50 58 70 68', 1],
  ],
  slak: [
    ['wash', 'M56 26 A25 25 0 1 0 56.1 26 Z', 0.4], ['line', 'M56 52 Q62 50 60 45 Q54 39 48 46 Q43 56 52 62 Q66 66 71 52 Q72 36 56 32 Q38 32 34 50 Q33 70 52 76 Q78 78 82 52 Q82 28 58 25', 2.8],
    ['line', 'M36 66 Q30 72 26 60 Q24 48 16 48 Q8 50 12 62 Q18 78 32 82 L84 82 Q94 82 96 86', 3], ['line', 'M14 49 L8 34 M20 48 L20 32', 2], ['dot', 'M8 33', 2.8], ['dot', 'M20 31', 2.8], ['line', 'M6 90 Q40 86 94 91', 1.6],
  ],
  kroon: [
    ['wash', 'M20 72 L14 34 L34 52 L50 22 L66 52 L86 34 L80 72 Z', 0.45], ['line', 'M20 72 L14 34 L34 52 L50 22 L66 52 L86 34 L80 72', 2.8], ['line', 'M20 72 Q50 66 80 72 L79 84 Q50 78 21 84 L20 72', 2.4],
    ['dot', 'M14 30', 4.4], ['dot', 'M50 17', 5], ['dot', 'M86 30', 4.4], ['dot', 'M34 77', 3], ['dot', 'M50 75', 3.6], ['dot', 'M66 77', 3], ['line', 'M36 62 Q50 40 64 62', 1.4],
  ],
  mot: [
    ['wash', 'M48 40 Q26 10 6 24 Q6 50 30 56 Q16 72 28 84 Q44 80 49 60 Z', 0.4], ['wash', 'M52 40 Q74 10 94 24 Q94 50 70 56 Q84 72 72 84 Q56 80 51 60 Z', 0.4],
    ['line', 'M48 40 Q26 10 6 24 Q6 50 30 56 Q16 72 28 84 Q44 80 49 60', 2.3], ['line', 'M52 40 Q74 10 94 24 Q94 50 70 56 Q84 72 72 84 Q56 80 51 60', 2.3], ['line', 'M50 34 L50 74', 5], ['line', 'M49 33 Q44 18 36 14 M51 33 Q56 18 64 14', 1.7],
    ['line', 'M25 32 A6 6 0 1 0 25.1 32 M75 32 A6 6 0 1 0 75.1 32', 2], ['dot', 'M25 38', 2.4], ['dot', 'M75 38', 2.4], ['line', 'M12 26 Q30 30 45 46 M88 26 Q70 30 55 46', 1.1], ['line', 'M30 72 Q36 72 40 66 M70 72 Q64 72 60 66', 1.2],
  ],
  lijm: [
    ['wash', 'M36 34 Q18 50 24 72 Q30 88 50 88 Q70 88 76 72 Q82 50 64 34 Z', 0.35], ['line', 'M34 26 L66 26 M36 26 Q40 32 36 36 Q18 50 24 72 Q30 88 50 88 Q70 88 76 72 Q82 50 64 36 Q60 32 64 26', 2.6],
    ['line', 'M44 36 L52 48 L42 58 L56 68 L48 88', 3.4], ['line', 'M52 48 L68 44 M42 58 L25 62 M56 68 L74 74', 2.4], ['line', 'M58 25 L72 4', 2.8], ['line', 'M72 4 Q80 2 78 10 Q74 14 69 9', 3],
  ],
  haan: [
    ['wash', 'M34 30 Q28 48 36 64 Q50 78 66 66 Q74 56 70 44 Q56 54 48 40 Z', 0.5], ['line', 'M34 28 Q26 48 36 64 Q50 78 66 66 Q72 58 71 44 Q56 54 47 38 Q48 26 42 22 Q34 20 34 28', 2.4],
    ['line', 'M34 27 L23 30 L34 33', 2.4], ['line', 'M35 20 Q32 10 38 15 Q39 6 43 14 Q48 7 47 20', 2.6], ['line', 'M33 34 Q28 42 34 42', 2.4], ['dot', 'M39 26', 2.2],
    ['line', 'M70 48 Q74 20 92 18 M71 52 Q82 30 96 34 M70 58 Q86 44 94 52 M68 62 Q84 58 88 68', 2.8], ['line', 'M42 48 Q50 62 62 56 M44 54 Q50 66 58 62', 1.5], ['line', 'M46 71 L44 86 M56 71 L58 86 M37 88 L44 86 L50 89 M52 89 L58 86 L65 88', 2],
  ],
};
PICTURES.vissen = PICTURES.tegendeel;

const sheet = (w, h = w) => Object.assign(document.createElement('canvas'), { width: w, height: h });
const rng = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const svg = document.createElementNS('http://www.w3.org/2000/svg', 'path');

/** Stamp a loaded brush along a path: thick in the belly, thin where it lifts, never quite even. */
function stroke(ctx, d, width, { ink, dark, random }) {
  for (const part of d.split(/(?=M)/)) {
    svg.setAttribute('d', part);
    const length = svg.getTotalLength();
    const n = Math.max(2, Math.ceil(length / 0.55));
    const lean = random() * 0.35 + 0.15;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const p = svg.getPointAtLength(t * length);
      const lift = Math.min(1, 0.45 + Math.sin(Math.PI * Math.min(1, Math.max(0, t * (1 - lean) + lean * 0.5))) * 0.75);
      const r = (width / 2) * lift * (0.9 + random() * 0.2);
      ctx.globalAlpha = 0.5 + random() * 0.35;
      ctx.fillStyle = random() < 0.4 ? dark : ink;
      ctx.beginPath();
      ctx.arc(p.x + (random() - 0.5) * 0.25, p.y + (random() - 0.5) * 0.25, Math.max(0.35, r), 0, 7);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

const drawn = new Map();
/** One of the pictures, on a transparent sheet. `gold`: lustre instead of cobalt. */
export function picture(name, size = 256, gold = false) {
  const key = `${name}:${size}:${gold}`;
  if (drawn.has(key)) return drawn.get(key);
  const c = sheet(size);
  const ctx = c.getContext('2d');
  const random = rng(name.length * 7919 + name.charCodeAt(0) * 31 + name.charCodeAt(1));
  const ink = gold ? '#eab54c' : INK.cobalt;
  const dark = gold ? '#c98a2b' : INK.deep;
  const soft = gold ? '#b97f2a' : INK.wash;
  ctx.scale(size / 100, size / 100);
  ctx.lineJoin = 'round';
  for (const [kind, d, amount] of PICTURES[name] ?? []) {
    if (kind === 'line') stroke(ctx, d, amount, { ink, dark, random });
    else if (kind === 'dot') {
      const [x, y] = d.slice(1).split(' ').map(Number);
      ctx.fillStyle = dark;
      ctx.beginPath(); ctx.arc(x, y, amount * 0.75, 0, 7); ctx.fill();
    } else {
      const shape = new Path2D(d);
      if (kind === 'clear') { ctx.globalCompositeOperation = 'destination-out'; ctx.fill(shape); ctx.globalCompositeOperation = 'source-over'; continue; }
      ctx.save();
      ctx.clip(shape);
      ctx.globalAlpha = amount;
      ctx.fillStyle = soft;
      ctx.fill(shape);
      // the wash runs and pools
      for (let i = 0; i < 26; i++) {
        const x = random() * 100, y = random() * 100, r = 6 + random() * 16;
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        const tint = random() < 0.5 ? (gold ? '224,169,63' : '31,63,158') : gold ? '247,213,131' : '143,171,226';
        g.addColorStop(0, `rgba(${tint},1)`);
        g.addColorStop(1, `rgba(${tint},0)`);
        ctx.globalAlpha = amount * 0.4;
        ctx.fillStyle = g;
        ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
      }
      ctx.globalAlpha = amount * 0.55;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.6;
      ctx.stroke(shape);
      ctx.restore();
    }
  }
  drawn.set(key, c);
  return c;
}

function crackle(ctx, S, random, color, count = 13) {
  ctx.strokeStyle = color;
  for (let i = 0; i < count; i++) {
    let x = random() * S, y = random() * S, a = random() * 6.3;
    ctx.lineWidth = 0.5 + random() * 0.7;
    ctx.beginPath(); ctx.moveTo(x, y);
    for (let k = 0; k < 14; k++) {
      a += (random() - 0.5) * 1.1;
      x += Math.cos(a) * S * 0.045; y += Math.sin(a) * S * 0.045;
      ctx.lineTo(x, y);
      if (random() < 0.2) a += random() < 0.5 ? 1.4 : -1.4;
    }
    ctx.stroke();
  }
}

/** The ox head and the spider: what Delft potters put in the corners. */
function corners(ctx, S, kind, colour) {
  const ox = 'M4 21 Q3 10 11 8 Q16 8 15 13 Q12 15 10.5 12.5 M21 4 Q10 3 8 11 Q8 16 13 15 Q15 12 12.5 10.5 M5 5 L11 11 M13 13 L19 19 M17 13 Q21 13 22 9 M13 17 Q13 21 9 22';
  const spider = 'M12 12 L5 5 M12 12 L20 20 M12 12 L4 12 M12 12 L12 4 M12 12 L20 9 M12 12 L9 20 M12 12 L18 5 M12 12 L5 18';
  const random = rng(77);
  for (let q = 0; q < 4; q++) {
    ctx.save();
    ctx.translate(S / 2, S / 2); ctx.rotate((q * Math.PI) / 2); ctx.translate(-S / 2, -S / 2); ctx.scale(S / 128, S / 128);
    stroke(ctx, kind ? spider : ox, 1.9, { ...colour, random });
    if (kind) { ctx.fillStyle = colour.dark; ctx.beginPath(); ctx.arc(12, 12, 2.6, 0, 7); ctx.fill(); }
    ctx.restore();
  }
}

export const FACE = 320;
const blanks = {};
/** Empty glazed tile, four different ones. kind: 'plain' | 'gold' | 'black'. */
export function blank(kind = 'plain', variant = 0) {
  const key = kind + variant;
  if (blanks[key]) return blanks[key];
  const S = FACE;
  const c = sheet(S);
  const ctx = c.getContext('2d');
  const random = rng(991 + variant * 137 + kind.length * 17);
  const black = kind === 'black';
  ctx.fillStyle = black ? '#10131f' : INK.glaze;
  ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 22; i++) {
    const x = random() * S, y = random() * S, r = S * (0.12 + random() * 0.3);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const [tint, a] = black ? ['40,50,92', 0.35] : [['212,224,238', 0.5], ['255,253,244', 0.7], ['226,229,214', 0.45]][i % 3];
    g.addColorStop(0, `rgba(${tint},${a})`);
    g.addColorStop(1, `rgba(${tint},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);
  }
  crackle(ctx, S, random, black ? 'rgba(150,160,200,.12)' : 'rgba(76,84,110,.17)', 15);
  for (let i = 0; i < 16; i++) { // pinholes in the glaze
    ctx.fillStyle = `rgba(${black ? '190,190,220' : '96,70,56'},${0.12 + random() * 0.25})`;
    ctx.beginPath(); ctx.arc(random() * S, random() * S, 0.6 + random() * 1.1, 0, 7); ctx.fill();
  }
  // glaze runs thin at the rim, the clay shines through
  ctx.strokeStyle = black ? 'rgba(120,70,40,.55)' : 'rgba(168,104,66,.42)';
  for (let i = 0; i < 3; i++) { ctx.lineWidth = 7 - i * 2.4; ctx.strokeRect(0, 0, S, S); }
  const gold = { ink: '#e0a93f', dark: '#bd7f22' };
  corners(ctx, S, variant % 2, black || kind === 'gold' ? gold : { ink: INK.cobalt, dark: INK.deep });
  if (kind === 'gold') {
    ctx.strokeStyle = '#d79f36'; ctx.lineWidth = S * 0.03; ctx.strokeRect(S * 0.026, S * 0.026, S * 0.948, S * 0.948);
    ctx.strokeStyle = '#f6d98f'; ctx.lineWidth = 1.6; ctx.strokeRect(S * 0.019, S * 0.019, S * 0.962, S * 0.962);
  }
  return (blanks[key] = c);
}

export const DUTCH = '"IM Fell DW Pica", "IM Fell English", Georgia, serif';
const inks = new Map();
/** Letters written with the brush: denser at the edges, blotted inside. */
export function lettering(ctx, text, x, y, size, maxWidth, { gold = false, italic = false, bold = 0.035, align = 'center' } = {}) {
  ctx.save();
  let px = size;
  const font = (s) => `${italic ? 'italic ' : ''}400 ${s}px ${DUTCH}`;
  ctx.font = font(px);
  const wide = ctx.measureText(text).width * 1.03;
  if (wide > maxWidth) ctx.font = font((px = (px * maxWidth) / wide));
  if (!inks.has(gold)) {
    const p = sheet(200);
    const q = p.getContext('2d');
    const random = rng(4242);
    q.fillStyle = gold ? '#d29a35' : '#17318a';
    q.fillRect(0, 0, 200, 200);
    for (let i = 0; i < 90; i++) {
      q.fillStyle = gold ? ['#f3cd74', '#a86d1c'][i % 2] : ['#0c1d5c', '#2c50b4', '#122a7a'][i % 3];
      q.globalAlpha = 0.25;
      q.beginPath(); q.arc(random() * 200, random() * 200, 4 + random() * 15, 0, 7); q.fill();
    }
    inks.set(gold, p);
  }
  const ink = ctx.createPattern(inks.get(gold), 'repeat');
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.lineJoin = 'round';
  ctx.fillStyle = ink; ctx.strokeStyle = ink;
  ctx.lineWidth = px * bold;
  ctx.strokeText(text, x, y);
  ctx.fillText(text, x, y);
  ctx.restore();
  return px;
}

function bell(ctx, S, heard) {
  // a carillon bell: you hear this word, you don't read it
  ctx.drawImage(picture('bel', 256), S * 0.23, S * (heard ? 0.1 : 0.21), S * 0.54, S * 0.54);
}

/**
 * The side you play from. how: 'word', 'ear' (sound only) or 'hole' (a word missing from a sentence).
 */
export function front(word, { gold = false, how = 'word', heard = false, worn = false, variant = 0, value = 0 } = {}) {
  const S = FACE;
  const c = sheet(S);
  const ctx = c.getContext('2d');
  ctx.drawImage(blank(gold ? 'gold' : 'plain', variant), 0, 0);
  if (how === 'ear') {
    bell(ctx, S, heard);
    if (heard) lettering(ctx, `${word.word[0]}…`, S / 2, S * 0.84, S * 0.24, S * 0.6);
  } else if (how === 'hole') {
    lettering(ctx, '?', S / 2, S * 0.62, S * 0.42, S * 0.5);
    stroke(ctx, `M${S * 0.24} ${S * 0.74} Q${S * 0.5} ${S * 0.71} ${S * 0.76} ${S * 0.74}`, S * 0.018, { ink: INK.cobalt, dark: INK.deep, random: rng(9) });
  } else {
    const long = word.word.length > 9;
    lettering(ctx, word.word, S / 2, S * (word.article ? 0.62 : 0.57), S * 0.25, S * (long ? 0.93 : 0.82));
    if (word.article && !worn) lettering(ctx, word.article, S / 2, S * 0.345, S * 0.135, S * 0.6, { italic: true, bold: 0.03 });
    if (word.article && worn) { // the article rubbed away
      ctx.save(); ctx.globalAlpha = 0.2; ctx.filter = 'blur(3px)';
      ctx.fillStyle = INK.cobalt; ctx.fillRect(S * 0.4, S * 0.27, S * 0.2, S * 0.06); ctx.restore();
    }
  }
  for (let i = 0; i < value; i++) { // one dot for every ten chips
    ctx.fillStyle = gold ? '#c98a2b' : INK.cobalt;
    ctx.beginPath(); ctx.arc(S * (0.5 + (i - (value - 1) / 2) * 0.062), S * 0.9, S * 0.017, 0, 7); ctx.fill();
  }
  return c;
}

/** The side with the truth on it. `grown` 0..1: how far the painter has got. */
export function back(word, family, { gold = false, variant = 0, grown = 1, ctx = null } = {}) {
  const S = FACE;
  const c = ctx?.canvas ?? sheet(S);
  ctx ??= c.getContext('2d');
  ctx.drawImage(blank(gold ? 'gold' : 'plain', variant), 0, 0);
  const pic = picture(family ?? 'bont', 220);
  ctx.save();
  if (grown < 1) { // the brush sweeps down over the tile
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const p = Math.max(0, Math.min(1, grown * 6 - i));
      if (p > 0) ctx.rect(i % 2 ? S * (0.9 - 0.8 * p) : S * 0.1, S * (0.04 + i * 0.105), S * 0.8 * p, S * 0.115);
    }
    ctx.clip();
  }
  ctx.drawImage(pic, S * 0.2, S * 0.05, S * 0.6, S * 0.6);
  ctx.restore();
  const en = word.en.replace(/^to /, '');
  const size = lettering(ctx, en, S / 2, S * 0.8, S * 0.18, S * 0.88);
  lettering(ctx, (word.article ? `${word.article} ` : '') + word.word, S / 2, S * 0.92, Math.min(size * 0.8, S * 0.105), S * 0.66, { italic: true, bold: 0.02, gold });
  return c;
}

/** Lustre tile: gold on black Delft. */
export function lustre(id) {
  const S = FACE;
  const c = sheet(S);
  const ctx = c.getContext('2d');
  ctx.drawImage(blank('black', 1), 0, 0);
  ctx.strokeStyle = '#d79f36'; ctx.lineWidth = 3; ctx.strokeRect(S * 0.03, S * 0.03, S * 0.94, S * 0.94);
  ctx.drawImage(picture(id, 256, true), S * 0.14, S * 0.14, S * 0.72, S * 0.72);
  return c;
}

/** One big letter, for the title. */
export function letter(l, variant) {
  const c = sheet(FACE);
  const ctx = c.getContext('2d');
  ctx.drawImage(blank('plain', variant), 0, 0);
  lettering(ctx, l, FACE / 2, FACE * 0.74, FACE * 0.72, FACE * 0.8, { bold: 0.045 });
  return c;
}

/** A round Delft plate with its picture in the well. */
export function plate(id) {
  const S = 512;
  const c = sheet(S);
  const ctx = c.getContext('2d');
  const random = rng(id.length * 97 + id.charCodeAt(0));
  ctx.fillStyle = INK.glaze; ctx.fillRect(0, 0, S, S);
  crackle(ctx, S, random, 'rgba(76,84,110,.14)', 16);
  const colour = { ink: INK.cobalt, dark: INK.deep, random };
  const ring = (r, w) => stroke(ctx, `M${256 + r} 256 A${r} ${r} 0 1 1 ${256 + r - 0.1} 255`, w, colour);
  ctx.save();
  ctx.beginPath(); ctx.arc(256, 256, 252, 0, 7); ctx.arc(256, 256, 186, 0, 7, true); ctx.clip();
  ctx.globalAlpha = 0.17; ctx.fillStyle = INK.wash; ctx.fillRect(0, 0, S, S); ctx.globalAlpha = 1;
  const n = 12;
  for (let i = 0; i < n; i++) {
    ctx.save(); ctx.translate(256, 256); ctx.rotate((i / n) * Math.PI * 2); ctx.translate(0, -218);
    if (i % 2) {
      stroke(ctx, 'M-26 6 Q-14 -18 0 2 Q14 -18 26 6 M0 2 L0 20', 5, colour);
      stroke(ctx, 'M-14 14 Q0 24 14 14', 3, colour);
    } else {
      stroke(ctx, 'M0 -16 Q14 0 0 18 Q-14 0 0 -16', 6, colour);
      stroke(ctx, 'M-22 0 Q-12 -10 -8 0 M22 0 Q12 -10 8 0', 4, colour);
    }
    ctx.restore();
  }
  ctx.restore();
  ring(246, 5); ring(188, 5); ring(178, 2);
  if (id === 'de' || id === 'het') lettering(ctx, id, 256, 300, 160, 260);
  else ctx.drawImage(picture(id, 290), 256 - 132, 256 - 134, 264, 264);
  return c;
}

/** Midnight cloth with the painted lines of a gaming table. Sized to the screen. */
export function cloth(w, h, ratio, lines) {
  const c = sheet(Math.round(w * ratio), Math.round(h * ratio));
  const ctx = c.getContext('2d');
  ctx.scale(ratio, ratio);
  ctx.fillStyle = '#122453'; ctx.fillRect(0, 0, w, h);
  const pool = ctx.createRadialGradient(w / 2, h * 0.42, 0, w / 2, h * 0.42, Math.max(w, h) * 0.62);
  pool.addColorStop(0, 'rgba(38,72,158,.75)'); pool.addColorStop(0.55, 'rgba(24,46,108,.4)'); pool.addColorStop(1, 'rgba(5,9,30,.75)');
  ctx.fillStyle = pool; ctx.fillRect(0, 0, w, h);
  const random = rng(5);
  // weave
  const weave = sheet(64);
  const q = weave.getContext('2d');
  const px = q.createImageData(64, 64);
  for (let i = 0; i < px.data.length; i += 4) { const v = random() * 255; px.data.set([v, v, v, 26 + random() * 14], i); }
  q.putImageData(px, 0, 0);
  ctx.globalCompositeOperation = 'overlay';
  ctx.fillStyle = ctx.createPattern(weave, 'repeat'); ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'source-over';
  const chalk = { ink: 'rgba(226,232,240,.75)', dark: 'rgba(170,190,226,.8)', random };
  lines?.(ctx, {
    line: (d, width) => stroke(ctx, d, width, chalk),
    /** letters along an arc whose lowest point is (x, y) */
    arc: (text, x, y, r, size, spacing = 1.18) => {
      ctx.save();
      ctx.font = `400 ${size}px ${DUTCH}`; ctx.fillStyle = 'rgba(214,224,242,.62)'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const total = [...text].reduce((n, l) => n + ctx.measureText(l).width * spacing, 0);
      let a = total / r / 2;
      ctx.translate(x, y - r);
      for (const l of text) {
        const half = (ctx.measureText(l).width * spacing) / r / 2;
        a -= half;
        ctx.save(); ctx.rotate(a); ctx.translate(0, r); ctx.fillText(l, 0, 0); ctx.restore();
        a -= half;
      }
      ctx.restore();
    },
  });
  return c;
}
