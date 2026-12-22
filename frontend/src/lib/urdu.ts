// Numbers and months in Urdu, for the paper slip.

const MONTHS = ['جنوری', 'فروری', 'مارچ', 'اپریل', 'مئی', 'جون', 'جولائی', 'اگست', 'ستمبر', 'اکتوبر', 'نومبر', 'دسمبر'];

/** 1 to 99: in Urdu each of these has its own name. */
const NUMBERS = [
  'ایک دو تین چار پانچ چھ سات آٹھ نو دس',
  'گیارہ بارہ تیرہ چودہ پندرہ سولہ سترہ اٹھارہ انیس بیس',
  'اکیس بائیس تئیس چوبیس پچیس چھبیس ستائیس اٹھائیس انتیس تیس',
  'اکتیس بتیس تینتیس چونتیس پینتیس چھتیس سینتیس اڑتیس انتالیس چالیس',
  'اکتالیس بیالیس تینتالیس چوالیس پینتالیس چھیالیس سینتالیس اڑتالیس انچاس پچاس',
  'اکیاون باون ترپن چون پچپن چھپن ستاون اٹھاون انسٹھ ساٹھ',
  'اکسٹھ باسٹھ ترسٹھ چونسٹھ پینسٹھ چھیاسٹھ سڑسٹھ اڑسٹھ انہتر ستر',
  'اکہتر بہتر تہتر چوہتر پچھتر چھہتر ستتر اٹھہتر اناسی اسی',
  'اکیاسی بیاسی تراسی چوراسی پچاسی چھیاسی ستاسی اٹھاسی نواسی نوے',
  'اکانوے بانوے ترانوے چورانوے پچانوے چھیانوے ستانوے اٹھانوے ننانوے',
]
  .join(' ')
  .split(' ');

const UNITS: [size: number, name: string][] = [
  [10_000_000, 'کروڑ'],
  [100_000, 'لاکھ'],
  [1_000, 'ہزار'],
  [100, 'سو'],
];

function inWords(value: number): string {
  const parts: string[] = [];
  let rest = value;
  for (const [size, name] of UNITS) {
    const count = Math.floor(rest / size);
    if (count) parts.push(`${count > 99 ? inWords(count) : NUMBERS[count - 1]} ${name}`);
    rest %= size;
  }
  if (rest) parts.push(NUMBERS[rest - 1]);
  return parts.join(' ');
}

export const rupeesInUrdu = (amount: number): string => `${amount ? inWords(amount) : 'صفر'} روپے`;

export const monthInUrdu = (month: string): string => `${MONTHS[Number(month.slice(5)) - 1]} ${month.slice(0, 4)}`;
