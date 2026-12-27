import { PAPER_WIDTH } from '../components/Paper';

const PAGE_WIDTH_MM = 210;
const MARGIN_MM = 8;
/** Twice the screen size keeps the Urdu sharp on paper. */
const SHARPNESS = 2;

/**
 * Saves every sheet inside `container` as one page of a PDF. The sheets are
 * drawn by the browser and saved as pictures, because PDF libraries cannot
 * join Nastaliq letters.
 */
export async function savePdf(container: HTMLElement, fileName: string): Promise<void> {
  const [{ toCanvas }, { jsPDF }] = await Promise.all([import('html-to-image'), import('jspdf')]);
  const sheets = [...container.querySelectorAll<HTMLElement>('.paper')];
  const width = PAGE_WIDTH_MM - 2 * MARGIN_MM;
  let pdf: InstanceType<typeof jsPDF> | undefined;
  for (const sheet of sheets) {
    const canvas = await toCanvas(sheet, {
      width: PAPER_WIDTH,
      height: sheet.offsetHeight,
      pixelRatio: SHARPNESS,
      style: { transform: 'none' },
    });
    const height = (width * canvas.height) / canvas.width;
    const page: [number, number] = [PAGE_WIDTH_MM, height + 2 * MARGIN_MM];
    const orientation = page[0] > page[1] ? 'landscape' : 'portrait';
    if (pdf) pdf.addPage(page, orientation);
    else pdf = new jsPDF({ unit: 'mm', format: page, orientation });
    pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', MARGIN_MM, MARGIN_MM, width, height);
  }
  pdf?.save(fileName);
}
