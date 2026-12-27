import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { useSave } from '../lib/hooks';
import { savePdf } from '../lib/pdf';
import { FormError, Icon, Label } from './ui';

/** Sheets are always laid out at this width, so a phone shows the same paper, only smaller. */
export const PAPER_WIDTH = 760;

export function Paper({ className, children }: { className: string; children: ReactNode }) {
  const frame = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLElement>(null);
  const [size, setSize] = useState({ scale: 1, height: 0 });

  useEffect(() => {
    const measure = () => {
      const scale = Math.min(1, frame.current!.clientWidth / PAPER_WIDTH);
      setSize({ scale, height: sheet.current!.offsetHeight * scale });
    };
    const observer = new ResizeObserver(measure);
    observer.observe(frame.current!);
    observer.observe(sheet.current!);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="paper-frame" ref={frame} style={{ height: size.height || undefined }}>
      <article className={`paper ${className}`} dir="rtl" lang="ur" ref={sheet} style={{ width: PAPER_WIDTH, transform: `scale(${size.scale})` }}>
        {children}
      </article>
    </div>
  );
}

export function PaperButtons({ sheets, fileName, printLabel }: { sheets: RefObject<HTMLDivElement | null>; fileName: string; printLabel: string }) {
  const { saving, error, save } = useSave();
  return (
    <>
      <button className="btn primary" onClick={() => window.print()}><Icon name="print" /><Label en={printLabel} ur="پرنٹ کریں" /></button>
      <button className="btn" disabled={saving} onClick={() => save(() => savePdf(sheets.current!, fileName))}>
        <Icon name="download" />{saving ? 'Making PDF…' : <Label en="Save PDF" ur="پی ڈی ایف" />}
      </button>
      <FormError message={error} />
    </>
  );
}
