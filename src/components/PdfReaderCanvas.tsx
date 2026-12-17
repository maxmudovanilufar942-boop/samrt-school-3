import React, { useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Maximize2,
  Minimize2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface PdfReaderCanvasProps {
  pdfData: Uint8Array;
  title: string;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
}

interface PdfPageItemProps {
  pdfDoc: pdfjsLib.PDFDocumentProxy;
  pageNumber: number;
  scale: number;
  containerWidth: number;
  onRegisterRef: (pageNumber: number, el: HTMLDivElement | null) => void;
}

function PdfPageItem({
  pdfDoc,
  pageNumber,
  scale,
  containerWidth,
  onRegisterRef,
}: PdfPageItemProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isVisible, setIsVisible] = useState(pageNumber <= 2);
  const [renderedKey, setRenderedKey] = useState<string>('');
  const [dimensions, setDimensions] = useState<{ w: number; h: number }>({ w: 760, h: 1075 });

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setIsVisible(true);
        }
      },
      { rootMargin: '500px 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!isVisible) return;
    let cancelled = false;
    let renderTask: pdfjsLib.RenderTask | null = null;

    const renderPage = async () => {
      try {
        const page = await pdfDoc.getPage(pageNumber);
        if (cancelled) return;

        const baseViewport = page.getViewport({ scale: 1 });
        const maxAvailable = Math.max(320, Math.min(1200, containerWidth - 24));
        const fitScale = (maxAvailable / baseViewport.width) * scale;
        const viewport = page.getViewport({ scale: fitScale });

        setDimensions({
          w: Math.floor(viewport.width),
          h: Math.floor(viewport.height),
        });

        const canvas = canvasRef.current;
        if (!canvas || cancelled) return;

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.floor(viewport.width * dpr);
        canvas.height = Math.floor(viewport.height * dpr);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;

        const transform = dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : undefined;
        renderTask = page.render({
          canvas,
          viewport,
          transform,
        });
        await renderTask.promise;
        if (!cancelled) {
          setRenderedKey(`${pageNumber}-${scale}-${Math.floor(containerWidth)}`);
        }
      } catch {
        // Ignore cancelled render task when zooming/closing quickly
      }
    };

    renderPage();

    return () => {
      cancelled = true;
      if (renderTask) {
        try {
          renderTask.cancel();
        } catch {
          // ignore
        }
      }
    };
  }, [pdfDoc, pageNumber, scale, containerWidth, isVisible]);

  const currentKey = `${pageNumber}-${scale}-${Math.floor(containerWidth)}`;

  return (
    <div
      ref={(el) => {
        wrapperRef.current = el;
        onRegisterRef(pageNumber, el);
      }}
      data-page-number={pageNumber}
      className="relative mx-auto overflow-hidden rounded-lg border border-slate-300 bg-white shadow-sm"
      style={{ width: `${dimensions.w}px`, minHeight: `${dimensions.h}px` }}
    >
      <canvas ref={canvasRef} className="block bg-white" />
      {renderedKey !== currentKey && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-white/60 text-xs text-slate-500">
          <Loader2 className="mr-1.5 h-4 w-4 animate-spin text-blue-700" />
          {pageNumber}-sahifa yuklanmoqda...
        </div>
      )}
      <div className="border-t border-slate-100 bg-slate-50 px-3 py-1 text-right font-mono text-[10px] text-slate-500">
        {pageNumber}-sahifa
      </div>
    </div>
  );
}

export function PdfReaderCanvas({
  pdfData,
  title,
  isFullscreen = false,
  onToggleFullscreen,
}: PdfReaderCanvasProps) {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const pageRefs = useRef<Map<number, HTMLDivElement>>(new Map());

  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [numPages, setNumPages] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [containerWidth, setContainerWidth] = useState(960);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const updateWidth = () => {
      setContainerWidth(el.clientWidth || 960);
    };
    updateWidth();
    const ro = new ResizeObserver(updateWidth);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    let cancelled = false;
    let activeTask: pdfjsLib.PDFDocumentLoadingTask | null = null;

    const load = async () => {
      setLoading(true);
      setErrorMsg(null);
      setPdfDoc(null);
      setNumPages(0);
      setCurrentPage(1);

      try {
        const loadingTask = pdfjsLib.getDocument({
          data: pdfData.slice(),
        });
        activeTask = loadingTask;
        const doc = await loadingTask.promise;
        if (cancelled) {
          await loadingTask.destroy();
          return;
        }
        setPdfDoc(doc);
        setNumPages(doc.numPages);
      } catch (err: unknown) {
        if (!cancelled) {
          setErrorMsg(
            err instanceof Error && err.message
              ? `PDF hujjatini ochishda xatolik: ${err.message}`
              : 'PDF hujjatini brauzerda ko‘rsatib bo‘lmadi.'
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    load();

    return () => {
      cancelled = true;
      if (activeTask) {
        activeTask.destroy().catch(() => {});
      }
    };
  }, [pdfData]);

  const registerPageRef = (pageNumber: number, el: HTMLDivElement | null) => {
    if (el) {
      pageRefs.current.set(pageNumber, el);
    } else {
      pageRefs.current.delete(pageNumber);
    }
  };

  const scrollToPage = (targetPage: number) => {
    const clamped = Math.max(1, Math.min(numPages, targetPage));
    setCurrentPage(clamped);
    const targetEl = pageRefs.current.get(clamped);
    if (targetEl) {
      targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleScroll = () => {
    const container = scrollContainerRef.current;
    if (!container || numPages === 0) return;
    const containerTop = container.getBoundingClientRect().top;
    let closestPage = 1;
    let closestDistance = Infinity;

    pageRefs.current.forEach((el, pageNum) => {
      const dist = Math.abs(el.getBoundingClientRect().top - containerTop - 24);
      if (dist < closestDistance) {
        closestDistance = dist;
        closestPage = pageNum;
      }
    });
    if (closestPage !== currentPage) {
      setCurrentPage(closestPage);
    }
  };

  if (loading) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 text-sm text-slate-600">
        <Loader2 className="h-6 w-6 animate-spin text-blue-700" />
        <span>«{title}» sahifalari tayyorlanmoqda...</span>
      </div>
    );
  }

  if (errorMsg || !pdfDoc) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center">
        <AlertCircle className="h-8 w-8 text-red-600" />
        <p className="max-w-md text-sm font-medium text-slate-800">
          {errorMsg || 'Kitob sahifalarini ko‘rsatib bo‘lmadi.'}
        </p>
        <p className="text-xs text-slate-500">
          Yuqoridagi «Yuklab olish» tugmasi orqali kitobni qurilmangizga saqlab ochishingiz mumkin.
        </p>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-2 text-xs">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => scrollToPage(currentPage - 1)}
            disabled={currentPage <= 1}
            className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-45 whitespace-nowrap shrink-0"
            aria-label="Oldingi sahifa"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            Oldingi
          </button>

          <div className="inline-flex items-center gap-1.5 px-1 font-mono tabular-nums text-slate-700">
            <select
              value={currentPage}
              onChange={(e) => scrollToPage(Number(e.target.value))}
              aria-label="Sahifaga o‘tish"
              className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none"
            >
              {Array.from({ length: numPages }, (_, idx) => idx + 1).map((p) => (
                <option key={p} value={p}>
                  {p}-sahifa
                </option>
              ))}
            </select>
            <span className="text-slate-500">/ {numPages}</span>
          </div>

          <button
            type="button"
            onClick={() => scrollToPage(currentPage + 1)}
            disabled={currentPage >= numPages}
            className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-45 whitespace-nowrap shrink-0"
            aria-label="Keyingi sahifa"
          >
            Keyingi
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.7, Number((z - 0.15).toFixed(2))))}
            disabled={zoom <= 0.7}
            className="rounded-md border border-slate-300 bg-white p-1.5 text-slate-700 hover:bg-slate-50 disabled:opacity-45"
            aria-label="Kichiklashtirish"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoom(1)}
            className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-[11px] font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(1.6, Number((z + 0.15).toFixed(2))))}
            disabled={zoom >= 1.6}
            className="rounded-md border border-slate-300 bg-white p-1.5 text-slate-700 hover:bg-slate-50 disabled:opacity-45"
            aria-label="Kattalashtirish"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
          {onToggleFullscreen && (
            <button
              type="button"
              onClick={onToggleFullscreen}
              className="ml-1 inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              {isFullscreen ? (
                <>
                  <Minimize2 className="h-3.5 w-3.5" />
                  Kichraytirish
                </>
              ) : (
                <>
                  <Maximize2 className="h-3.5 w-3.5" />
                  To‘liq ekran
                </>
              )}
            </button>
          )}
        </div>
      </div>

      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        className="flex-1 space-y-4 overflow-y-auto bg-slate-200/80 p-2 sm:p-4"
      >
        {Array.from({ length: numPages }, (_, idx) => idx + 1).map((pageNum) => (
          <PdfPageItem
            key={pageNum}
            pdfDoc={pdfDoc}
            pageNumber={pageNum}
            scale={zoom}
            containerWidth={containerWidth}
            onRegisterRef={registerPageRef}
          />
        ))}
      </div>
    </div>
  );
}
