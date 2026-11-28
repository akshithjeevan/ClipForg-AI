import { AspectRatio, FramingMode } from '@clipforge/shared-types';

export interface CropFilterResult {
  filterGraph: string;
  targetWidth: number;
  targetHeight: number;
}

/**
 * Calculates FFmpeg crop and scale filter expressions for reframing.
 * Preserves subject focus with customizable horizontal centering (0-100%).
 */
export function calculateReframeFilter(
  sourceWidth: number,
  sourceHeight: number,
  targetAspectRatio: AspectRatio = '9:16',
  cropCenterPercent: number = 50 // 50% = center
): CropFilterResult {
  let targetRatio = 9 / 16;
  let targetW = 1080;
  let targetH = 1920;

  switch (targetAspectRatio) {
    case '9:16':
      targetRatio = 9 / 16;
      targetW = 1080;
      targetH = 1920;
      break;
    case '1:1':
      targetRatio = 1;
      targetW = 1080;
      targetH = 1080;
      break;
    case '4:5':
      targetRatio = 4 / 5;
      targetW = 1080;
      targetH = 1350;
      break;
    case '16:9':
    default:
      targetRatio = 16 / 9;
      targetW = 1920;
      targetH = 1080;
      break;
  }

  const srcRatio = sourceWidth / sourceHeight;

  if (Math.abs(srcRatio - targetRatio) < 0.01) {
    // Already target ratio, just scale with high-fidelity Lanczos algorithm
    return {
      filterGraph: `scale=${targetW}:${targetH}:flags=lanczos:force_original_aspect_ratio=decrease,pad=${targetW}:${targetH}:(ow-iw)/2:(oh-ih)/2`,
      targetWidth: targetW,
      targetHeight: targetH,
    };
  }

  if (srcRatio > targetRatio) {
    // Source is wider than target (e.g. 16:9 -> 9:16). We crop width and scale using Lanczos.
    const cropWidth = Math.round(sourceHeight * targetRatio);
    const maxOffset = sourceWidth - cropWidth;
    const clampedPercent = Math.max(0, Math.min(100, cropCenterPercent));
    const cropX = Math.round(maxOffset * (clampedPercent / 100));

    return {
      filterGraph: `crop=${cropWidth}:${sourceHeight}:${cropX}:0,scale=${targetW}:${targetH}:flags=lanczos`,
      targetWidth: targetW,
      targetHeight: targetH,
    };
  } else {
    // Source is taller than target. We crop height and scale using Lanczos.
    const cropHeight = Math.round(sourceWidth / targetRatio);
    const maxOffset = sourceHeight - cropHeight;
    const cropY = Math.round(maxOffset / 2);

    return {
      filterGraph: `crop=${sourceWidth}:${cropHeight}:0:${cropY},scale=${targetW}:${targetH}:flags=lanczos`,
      targetWidth: targetW,
      targetHeight: targetH,
    };
  }
}

