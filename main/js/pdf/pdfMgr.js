import * as pdfjsLib from 'pdfjs-dist';

// 1. Point to the worker file (must match your installed pdfjs-dist version)
// For Vite/Webpack, you can import the worker URL directly:
pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url,
).toString();

export async function renderPdf(url, canvasId) {
  // 2. Load the PDF document
  const loadingTask = pdfjsLib.getDocument({ url });
  const pdf = await loadingTask.promise;

  // 3. Fetch the first page
  const page = await pdf.getPage(1);

  // 4. Set up the canvas and HiDPI scaling
  const scale = 1.5;
  const viewport = page.getViewport({ scale });
  const outputScale = window.devicePixelRatio || 1;

  const canvas = document.getElementById(canvasId);
  const context = canvas.getContext('2d');

  canvas.width = Math.floor(viewport.width * outputScale);
  canvas.height = Math.floor(viewport.height * outputScale);
  canvas.style.width = `${Math.floor(viewport.width)}px`;
  canvas.style.height = `${Math.floor(viewport.height)}px`;

  const transform = outputScale !== 1 
    ? [outputScale, 0, 0, outputScale, 0, 0] 
    : null;

  // 5. Render the page onto the canvas
  const renderContext = {
    canvasContext: context,
    transform,
    viewport,
  };

  await page.render(renderContext).promise;
}

// Usage
// renderPdf('/sample.pdf', 'the-canvas');