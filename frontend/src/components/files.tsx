import { useState } from 'react';
import { api } from '../lib/api';
import type { Business, FileRef } from '../lib/types';
import { FormError, Icon, Label } from './ui';

export function UploadButton({ business, multiple, en, ur, onUploaded }: {
  business: Business;
  multiple?: boolean;
  en: string;
  ur: string;
  onUploaded: (files: FileRef[]) => void | Promise<void>;
}) {
  const [progress, setProgress] = useState('');
  const [error, setError] = useState('');

  const upload = async (files: File[]) => {
    setError('');
    const done: FileRef[] = [];
    try {
      for (const [index, file] of files.entries()) {
        setProgress(`Uploading ${index + 1} of ${files.length}…`);
        const form = new FormData();
        form.append('business', business);
        form.append('file', file);
        done.push(await api.post<FileRef>('/files', form));
      }
    } catch (failure) {
      setError((failure as Error).message);
    }
    try {
      if (done.length) await onUploaded(done);
    } catch (failure) {
      setError((failure as Error).message);
    }
    setProgress('');
  };

  return (
    <div>
      <label className="btn upload">
        <Icon name="upload" />
        {progress || <Label en={en} ur={ur} />}
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp,application/pdf"
          multiple={multiple}
          disabled={Boolean(progress)}
          onChange={(event) => {
            const files = [...(event.target.files ?? [])];
            event.target.value = '';
            if (files.length) void upload(files);
          }}
        />
      </label>
      <FormError message={error} />
    </div>
  );
}

/** Asks the server for a short-lived link each time, because the files are private. */
export function FileLink({ file }: { file: FileRef }) {
  const [error, setError] = useState('');
  const open = async () => {
    setError('');
    // Opened before the request, or phones block it as a pop-up.
    const tab = window.open('', '_blank');
    try {
      const { url } = await api.get<{ url: string }>(`/files/${file.id}/link`);
      if (tab) {
        tab.opener = null;
        tab.location.href = url;
      } else {
        window.location.href = url;
      }
    } catch (failure) {
      tab?.close();
      setError((failure as Error).message);
    }
  };
  return (
    <span>
      <button type="button" className="link" onClick={open}>{file.name}</button>
      <FormError message={error} />
    </span>
  );
}
