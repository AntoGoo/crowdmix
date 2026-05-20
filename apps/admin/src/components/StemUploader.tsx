import { useState } from 'react';
import { useDropzone } from 'react-dropzone';
import { uploadStem } from '../lib/api.js';
import { CATEGORIES, type StemCategory } from '@crowdmix/shared';

interface Props {
  sessionId: string;
  category: StemCategory;
  onUploaded: () => void;
}

export function StemUploader({ sessionId, category, onUploaded }: Props) {
  const [error, setError] = useState('');
  const [uploading, setUploading] = useState(false);
  const meta = CATEGORIES.find((c) => c.id === category)!;

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    accept: { 'audio/wav': ['.wav'], 'audio/mpeg': ['.mp3'] },
    multiple: true,
    onDrop: async (files) => {
      setError('');
      setUploading(true);
      try {
        for (const file of files) {
          const fd = new FormData();
          fd.append('file', file);
          fd.append('sessionId', sessionId);
          fd.append('category', category);
          fd.append('name', file.name);
          await uploadStem(fd);
        }
        onUploaded();
      } catch (err) {
        setError((err as Error).message);
      } finally {
        setUploading(false);
      }
    },
  });

  return (
    <div>
      <div
        {...getRootProps()}
        className={`rounded-xl border-2 border-dashed p-4 text-center text-sm cursor-pointer transition ${
          isDragActive ? 'border-fuchsia-400 bg-fuchsia-500/10' : 'border-neutral-700 hover:border-neutral-500'
        }`}
        style={{ borderColor: isDragActive ? meta.color : undefined }}
      >
        <input {...getInputProps()} />
        {uploading
          ? 'Upload en cours…'
          : isDragActive
          ? `Déposer ${meta.label}`
          : `Déposer .wav / .mp3 ici (${meta.label})`}
      </div>
      {error && <p className="text-red-400 text-xs mt-2">{error}</p>}
    </div>
  );
}
