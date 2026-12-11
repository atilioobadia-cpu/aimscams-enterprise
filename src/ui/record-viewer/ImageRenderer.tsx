import { useState } from 'react';
import type { ViewerRendererProps } from './types';

type ImageRendererProps = ViewerRendererProps & {
  objectUrl: string;
  fileName: string;
};

export function ImageRenderer({ objectUrl, fileName, zoom, rotation, fitMode }: ImageRendererProps) {
  const [failed, setFailed] = useState(false);
  const fitClass = fitMode === 'page' ? 'is-fit-page' : fitMode === 'width' ? 'is-fit-width' : 'is-actual-size';
  if (failed) {
    return (
      <div className="record-viewer-state">
        <strong>This image could not be previewed.</strong>
      </div>
    );
  }
  return (
    <div className={`record-viewer-image ${fitClass}`}>
      <img
        src={objectUrl}
        alt={fileName}
        style={{ transform: `rotate(${rotation}deg) scale(${zoom})` }}
        onError={() => setFailed(true)}
      />
    </div>
  );
}
