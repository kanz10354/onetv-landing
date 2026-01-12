// ImageCropEditor.js - Simple image crop/zoom/pan editor

export function ImageCropEditor(initialImageUrl, onSave, onCancel) {
  const overlay = document.createElement('div');
  overlay.style.cssText = `
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.9);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 10000;
    padding: 20px;
  `;

  const container = document.createElement('div');
  container.style.cssText = `
    background: var(--panel);
    border-radius: 12px;
    padding: 24px;
    max-width: 800px;
    width: 100%;
  `;

  const title = document.createElement('div');
  title.style.cssText = 'font-size: 18px; font-weight: 700; margin-bottom: 20px; color: var(--text);';
  title.textContent = 'Adjust Image';
  container.appendChild(title);

  // Canvas container
  const canvasContainer = document.createElement('div');
  canvasContainer.style.cssText = `
    position: relative;
    width: 600px;
    height: 400px;
    border: 2px solid var(--stroke);
    border-radius: 8px;
    overflow: hidden;
    background: var(--panel2);
    margin: 0 auto 20px;
    cursor: move;
  `;

  const canvas = document.createElement('canvas');
  canvas.width = 600;
  canvas.height = 400;
  canvasContainer.appendChild(canvas);

  // Crop overlay
  const cropOverlay = document.createElement('div');
  cropOverlay.style.cssText = `
    position: absolute;
    border: 2px solid #ffc107;
    box-shadow: 0 0 0 9999px rgba(0, 0, 0, 0.5);
    cursor: move;
  `;
  canvasContainer.appendChild(cropOverlay);

  // Resize handles
  const handles = ['nw', 'ne', 'sw', 'se', 'n', 's', 'e', 'w'];
  const handleElements = {};
  handles.forEach(pos => {
    const handle = document.createElement('div');
    handle.style.cssText = `
      position: absolute;
      width: 12px;
      height: 12px;
      background: #ffc107;
      border: 2px solid #fff;
      border-radius: 50%;
    `;
    
    // Position handles
    if (pos === 'nw') handle.style.cssText += 'top: -6px; left: -6px; cursor: nw-resize;';
    if (pos === 'ne') handle.style.cssText += 'top: -6px; right: -6px; cursor: ne-resize;';
    if (pos === 'sw') handle.style.cssText += 'bottom: -6px; left: -6px; cursor: sw-resize;';
    if (pos === 'se') handle.style.cssText += 'bottom: -6px; right: -6px; cursor: se-resize;';
    if (pos === 'n') handle.style.cssText += 'top: -6px; left: 50%; margin-left: -6px; cursor: n-resize;';
    if (pos === 's') handle.style.cssText += 'bottom: -6px; left: 50%; margin-left: -6px; cursor: s-resize;';
    if (pos === 'e') handle.style.cssText += 'top: 50%; right: -6px; margin-top: -6px; cursor: e-resize;';
    if (pos === 'w') handle.style.cssText += 'top: 50%; left: -6px; margin-top: -6px; cursor: w-resize;';
    
    cropOverlay.appendChild(handle);
    handleElements[pos] = handle;
  });

  container.appendChild(canvasContainer);

  const ctx = canvas.getContext('2d');
  const img = new Image();
  img.crossOrigin = 'anonymous';

  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;
  
  // Crop rectangle (in canvas coordinates)
  let cropRect = { x: 100, y: 50, width: 400, height: 300 };
  
  let isDragging = false;
  let isResizing = false;
  let resizeHandle = null;
  let startX = 0;
  let startY = 0;
  let startCropRect = null;

  function drawImage() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.scale(scale, scale);
    ctx.translate(-canvas.width / 2 + offsetX, -canvas.height / 2 + offsetY);
    
    // Draw image centered
    const imgAspect = img.width / img.height;
    const canvasAspect = canvas.width / canvas.height;
    let drawWidth, drawHeight, drawX, drawY;

    if (imgAspect > canvasAspect) {
      drawHeight = canvas.height;
      drawWidth = drawHeight * imgAspect;
    } else {
      drawWidth = canvas.width;
      drawHeight = drawWidth / imgAspect;
    }

    drawX = (canvas.width - drawWidth) / 2;
    drawY = (canvas.height - drawHeight) / 2;

    ctx.drawImage(img, drawX, drawY, drawWidth, drawHeight);
    ctx.restore();
    
    // Update crop overlay position
    updateCropOverlay();
  }
  
  function updateCropOverlay() {
    cropOverlay.style.left = cropRect.x + 'px';
    cropOverlay.style.top = cropRect.y + 'px';
    cropOverlay.style.width = cropRect.width + 'px';
    cropOverlay.style.height = cropRect.height + 'px';
  }

  img.onload = () => {
    drawImage();
  };
  img.src = initialImageUrl;

  // Handle resizing
  Object.keys(handleElements).forEach(pos => {
    const handle = handleElements[pos];
    handle.addEventListener('mousedown', (e) => {
      e.stopPropagation();
      isResizing = true;
      resizeHandle = pos;
      startX = e.clientX;
      startY = e.clientY;
      startCropRect = { ...cropRect };
    });
  });

  // Crop overlay drag
  cropOverlay.addEventListener('mousedown', (e) => {
    if (e.target !== cropOverlay) return;
    isDragging = true;
    startX = e.clientX - cropRect.x;
    startY = e.clientY - cropRect.y;
  });

  window.addEventListener('mousemove', (e) => {
    if (isDragging) {
      const newX = e.clientX - startX;
      const newY = e.clientY - startY;
      cropRect.x = Math.max(0, Math.min(canvas.width - cropRect.width, newX));
      cropRect.y = Math.max(0, Math.min(canvas.height - cropRect.height, newY));
      updateCropOverlay();
    } else if (isResizing && startCropRect) {
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      
      if (resizeHandle.includes('w')) {
        const newX = Math.max(0, startCropRect.x + dx);
        const newWidth = startCropRect.width - (newX - startCropRect.x);
        if (newWidth > 50) {
          cropRect.x = newX;
          cropRect.width = newWidth;
        }
      }
      if (resizeHandle.includes('e')) {
        cropRect.width = Math.max(50, Math.min(canvas.width - startCropRect.x, startCropRect.width + dx));
      }
      if (resizeHandle.includes('n')) {
        const newY = Math.max(0, startCropRect.y + dy);
        const newHeight = startCropRect.height - (newY - startCropRect.y);
        if (newHeight > 50) {
          cropRect.y = newY;
          cropRect.height = newHeight;
        }
      }
      if (resizeHandle.includes('s')) {
        cropRect.height = Math.max(50, Math.min(canvas.height - startCropRect.y, startCropRect.height + dy));
      }
      
      updateCropOverlay();
    }
  });

  window.addEventListener('mouseup', () => {
    isDragging = false;
    isResizing = false;
    resizeHandle = null;
    startCropRect = null;
  });

  // Controls
  const controls = document.createElement('div');
  controls.style.cssText = 'display: flex; gap: 12px; align-items: center; justify-content: center; margin-bottom: 20px;';

  const zoomOut = document.createElement('button');
  zoomOut.className = 'btn';
  zoomOut.textContent = '−  Zoom Out';
  zoomOut.onclick = () => {
    scale = Math.max(0.5, scale - 0.1);
    drawImage();
  };
  controls.appendChild(zoomOut);

  const resetBtn = document.createElement('button');
  resetBtn.className = 'btn';
  resetBtn.textContent = '⟲ Reset Crop';
  resetBtn.onclick = () => {
    scale = 1;
    offsetX = 0;
    offsetY = 0;
    cropRect = { x: 100, y: 50, width: 400, height: 300 };
    drawImage();
  };
  controls.appendChild(resetBtn);

  const zoomIn = document.createElement('button');
  zoomIn.className = 'btn';
  zoomIn.textContent = '+  Zoom In';
  zoomIn.onclick = () => {
    scale = Math.min(3, scale + 0.1);
    drawImage();
  };
  controls.appendChild(zoomIn);
  
  const fillBtn = document.createElement('button');
  fillBtn.className = 'btn';
  fillBtn.textContent = '⬛ Fill Canvas';
  fillBtn.onclick = () => {
    cropRect = { x: 0, y: 0, width: canvas.width, height: canvas.height };
    updateCropOverlay();
  };
  controls.appendChild(fillBtn);

  container.appendChild(controls);

  const hint = document.createElement('div');
  hint.style.cssText = 'color: var(--muted); font-size: 13px; text-align: center; margin-bottom: 20px;';
  hint.textContent = 'Drag crop box to move • Drag handles to resize • Zoom image to adjust';
  container.appendChild(hint);

  // Actions
  const actions = document.createElement('div');
  actions.style.cssText = 'display: flex; gap: 12px; justify-content: flex-end;';

  const cancelBtn = document.createElement('button');
  cancelBtn.className = 'btn';
  cancelBtn.textContent = 'Cancel';
  cancelBtn.onclick = () => {
    document.body.removeChild(overlay);
    if (onCancel) onCancel();
  };
  actions.appendChild(cancelBtn);

  const saveBtn = document.createElement('button');
  saveBtn.className = 'btn btnPrimary';
  saveBtn.textContent = '✓ Save & Use Image';
  saveBtn.onclick = () => {
    // Create a temporary canvas for the cropped region
    const cropCanvas = document.createElement('canvas');
    cropCanvas.width = cropRect.width;
    cropCanvas.height = cropRect.height;
    const cropCtx = cropCanvas.getContext('2d');
    
    // Draw only the cropped region
    cropCtx.drawImage(
      canvas,
      cropRect.x, cropRect.y, cropRect.width, cropRect.height,
      0, 0, cropRect.width, cropRect.height
    );
    
    const croppedDataUrl = cropCanvas.toDataURL('image/jpeg', 0.9);
    document.body.removeChild(overlay);
    if (onSave) onSave(croppedDataUrl);
  };
  actions.appendChild(saveBtn);

  container.appendChild(actions);
  overlay.appendChild(container);
  document.body.appendChild(overlay);
}
