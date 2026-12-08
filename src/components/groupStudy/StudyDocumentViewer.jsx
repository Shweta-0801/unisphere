import { useEffect, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  FileText,
  X
} from "lucide-react";
import { getNoteFileBlob } from "../../utils/notesFileStore";

export default function StudyDocumentViewer({
  material,
  currentPage = 1,
  onPageChange,
  onClose,
  onDownload
}) {
  const [pdfViewMode, setPdfViewMode] = useState("pages"); // "pages" | "native"
  const [blobUrl, setBlobUrl] = useState(null);
  const zoom = 100;
  const fitWidth = true;

  // Resolve stored IndexedDB binary Blob when previewing locally uploaded PDF/Image
  useEffect(() => {
    let active = true;
    let createdUrl = null;

    const resolveBlob = async () => {
      if (!material?.fileKey) {
        setBlobUrl(null);
        return;
      }
      try {
        const stored = await getNoteFileBlob(material.fileKey);
        if (!active || !stored?.blob) return;
        createdUrl = URL.createObjectURL(stored.blob);
        setBlobUrl(createdUrl);
      } catch {
        if (active) setBlobUrl(null);
      }
    };

    resolveBlob();
    return () => {
      active = false;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [material?.id, material?.fileKey]);

  if (!material) return null;

  const pages = Array.isArray(material.pages) && material.pages.length > 0
    ? material.pages
    : [
        {
          page: 1,
          title: material.title,
          text: material.description || "Study material preview.",
          insight: "Use Download to open the original file locally."
        }
      ];

  const totalPages = material.totalPages || pages.length || 1;
  const clampedPage = Math.max(1, Math.min(totalPages, Number(currentPage) || 1));
  const activePageObj = pages.find((p) => p.page === clampedPage) || pages[clampedPage - 1] || pages[0];
  const isNativePdfAvailable = Boolean(blobUrl && material.fileType === "PDF");
  const isImageAsset = Boolean(
    material.fileType === "IMAGE" || activePageObj?.isImage
  );

  const handleTogglePdfView = () => {
    setPdfViewMode((mode) => (mode === "pages" ? "native" : "pages"));
  };

  return (
    <section
      className="doc-viewer-shell"
      aria-label={`Study Document Viewer: ${material.title}`}
    >
      {/* Document Viewer Header */}
      <div className="doc-viewer-header">
        <div className="doc-viewer-title-col">
          <div className="doc-viewer-badges">
            <span className="doc-type-chip">{material.fileType || "PDF"}</span>
            {material.isDemo && <span className="demo-badge-tag">DEMO</span>}
          </div>
          <h2 className="doc-viewer-heading" title={material.title}>
            {material.title}
          </h2>
          <p className="doc-viewer-sub">
            {material.subject} · {material.topic}
            {material.unit ? ` · ${material.unit}` : ""}
          </p>
        </div>

        <div className="doc-viewer-head-actions">
          {onDownload && (
            <button
              type="button"
              onClick={() => onDownload(material)}
              className="doc-action-btn"
              title="Download or open resource"
            >
              {material.sourceType === "link" ? <ExternalLink size={14} /> : <Download size={14} />}
              <span className="doc-btn-label">
                {material.sourceType === "link" ? "Open" : "Download"}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            className="doc-action-btn doc-close-btn"
            aria-label="Close document viewer"
            title="Close Viewer"
          >
            <X size={15} />
          </button>
        </div>
      </div>

      {/* Minimal navigation: native PDF provides its own zoom and page controls. */}
      <div className="doc-viewer-toolbar">
        <div className="doc-page-nav" role="group" aria-label="Document page navigation">
          <button
            type="button"
            onClick={() => onPageChange?.(Math.max(1, clampedPage - 1))}
            disabled={clampedPage <= 1}
            className="doc-tool-btn"
            aria-label="Previous page"
            title="Previous Page"
          >
            <ChevronLeft size={15} />
          </button>
          <span className="doc-page-counter" aria-live="polite">
            Page <strong>{clampedPage}</strong> of <strong>{totalPages}</strong>
          </span>
          <button
            type="button"
            onClick={() => onPageChange?.(Math.min(totalPages, clampedPage + 1))}
            disabled={clampedPage >= totalPages}
            className="doc-tool-btn"
            aria-label="Next page"
            title="Next Page"
          >
            <ChevronRight size={15} />
          </button>
        </div>

        <div className="doc-zoom-controls" role="group" aria-label="Document view controls">
          {isNativePdfAvailable && (
            <button
              type="button"
              onClick={handleTogglePdfView}
              className={`doc-tool-btn doc-fit-btn ${pdfViewMode === "native" ? "active" : ""}`}
              title="Switch between Study Pages and the original PDF"
            >
              {pdfViewMode === "native" ? "Study Pages" : "Native PDF"}
            </button>
          )}
        </div>
      </div>

      {/* Document Content Canvas (Scrollable only inside this pane) */}
      <div className="doc-viewer-canvas-scroll">
        {isNativePdfAvailable && pdfViewMode === "native" ? (
          <iframe
            key={`${blobUrl}#page=${clampedPage}`}
            src={`${blobUrl}#page=${clampedPage}&zoom=page-width&navpanes=0`}
            title={material.title}
            className="doc-native-pdf-frame"
          />
        ) : (
          <article
            className={`doc-paper-sheet ${fitWidth ? "is-fit-width" : ""}`}
            style={
              fitWidth
                ? undefined
                : { width: `${Math.round(5.6 * zoom)}px`, maxWidth: "none" }
            }
          >
            <div className="doc-paper-watermark">
              <span>
                <FileText size={12} style={{ display: "inline", marginRight: "4px" }} />
                {material.fileName || material.title}
              </span>
              <span>
                Page {clampedPage} / {totalPages}
              </span>
            </div>

            <h3 className="doc-paper-title" style={{ fontSize: `${Math.max(15, 18 * (zoom / 100))}px` }}>
              {activePageObj?.title || material.title}
            </h3>

            {isImageAsset && (blobUrl || activePageObj?.imageDataUrl) && (
              <div className="doc-image-stage">
                <img
                  src={blobUrl || activePageObj.imageDataUrl}
                  alt={material.title}
                  style={{ width: fitWidth ? "100%" : `${zoom}%`, maxWidth: "100%" }}
                />
              </div>
            )}

            <div
              className="doc-paper-body"
              style={{ fontSize: `${Math.max(12, 13.5 * (zoom / 100))}px` }}
            >
              {activePageObj?.text}
            </div>

            {activePageObj?.insight && (
              <div className="doc-paper-insight">
                <strong>Key Study Note:</strong> {activePageObj.insight}
              </div>
            )}
          </article>
        )}
      </div>
    </section>
  );
}
