import * as T from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

// Displace an existing horizontal park surface using the luminance of a grayscale image.
// The original park geometry and attractions remain intact.
export function applyGrayscaleHeightMap(mesh, file, amplitude = 2.2) {
  return new Promise((resolve, reject) => {
    if (!mesh?.geometry || !file) return resolve(false);
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 256;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(image, 0, 0, 256, 256);
        const pixels = ctx.getImageData(0, 0, 256, 256).data;
        const position = mesh.geometry.attributes.position;
        const radius = 58;
        for (let i = 0; i < position.count; i++) {
          const x = position.getX(i), z = position.getZ(i);
          const u = T.MathUtils.clamp((x / (radius * 2)) + 0.5, 0, 1);
          const v = T.MathUtils.clamp(0.5 - z / (radius * 2), 0, 1);
          const px = Math.min(255, Math.floor(u * 255));
          const py = Math.min(255, Math.floor(v * 255));
          const k = (py * 256 + px) * 4;
          const gray = (pixels[k] * 0.299 + pixels[k + 1] * 0.587 + pixels[k + 2] * 0.114) / 255;
          // Preserve the original flat height as the zero point and soften the height range.
          position.setY(i, (gray - 0.48) * amplitude);
        }
        position.needsUpdate = true;
        mesh.geometry.computeVertexNormals();
        mesh.geometry.computeBoundingSphere();
        URL.revokeObjectURL(url);
        resolve(true);
      } catch (error) {
        URL.revokeObjectURL(url);
        reject(error);
      }
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Could not decode height map image'));
    };
    image.src = url;
  });
}
