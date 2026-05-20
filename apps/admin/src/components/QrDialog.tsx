import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

interface Props {
  url: string;
  onClose: () => void;
}

export function QrDialog({ url, onClose }: Props) {
  const [dataUrl, setDataUrl] = useState('');

  useEffect(() => {
    QRCode.toDataURL(url, { width: 600, margin: 2 })
      .then(setDataUrl)
      .catch(() => setDataUrl(''));
  }, [url]);

  async function copyLink() {
    await navigator.clipboard.writeText(url);
  }

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="bg-neutral-900 border border-neutral-700 rounded-2xl p-6 max-w-xl w-full">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-bold text-lg">QR Code de session</h2>
          <button onClick={onClose} className="text-neutral-400 hover:text-white">✕</button>
        </div>
        {dataUrl ? (
          <img src={dataUrl} alt="QR" className="w-full max-w-md mx-auto bg-white p-4 rounded-xl" />
        ) : (
          <div className="aspect-square bg-neutral-800 animate-pulse rounded-xl" />
        )}
        <div className="mt-4 flex gap-2">
          <input value={url} readOnly className="flex-1 rounded-lg bg-neutral-950 border border-neutral-800 px-3 py-2 text-sm" />
          <button onClick={copyLink} className="rounded-lg bg-fuchsia-600 hover:bg-fuchsia-500 px-3 py-2 text-sm">Copier</button>
        </div>
      </div>
    </div>
  );
}
