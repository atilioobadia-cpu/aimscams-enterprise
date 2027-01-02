import { useEffect, useRef, useState } from 'react';
import { Camera, Trash2, Upload, X } from 'lucide-react';
import { csrfHeaders } from '../api/csrf';
import { UserAvatar } from './UserAvatar';
import { notify } from './notify';

const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_BYTES = 2 * 1024 * 1024;

type ProfilePhotoModalProps = {
  open: boolean;
  onClose: () => void;
  currentAvatarUrl: string | null | undefined;
  displayName: string;
  email?: string | null;
  uploadEndpoint?: string;
  title?: string;
  onUpdated: (newAvatarUrl: string | null) => Promise<unknown>;
};

export function ProfilePhotoModal({
  open,
  onClose,
  currentAvatarUrl,
  displayName,
  email,
  uploadEndpoint = '/api/auth/me/avatar',
  title = 'Profile photo',
  onUpdated,
}: ProfilePhotoModalProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setSelectedFile(null);
      setPreviewUrl(null);
      setDragging(false);
      setError(null);
    }
  }, [open]);

  useEffect(() => {
    if (!selectedFile) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(selectedFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [selectedFile]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, busy, onClose]);

  if (!open) return null;

  function validateAndSelect(file: File | null | undefined) {
    setError(null);
    if (!file) return;
    if (!ALLOWED_TYPES.has(file.type.toLowerCase())) {
      setError('Please choose a PNG, JPEG, or WebP image.');
      return;
    }
    if (file.size > MAX_BYTES) {
      setError('Image must be 2 MB or smaller.');
      return;
    }
    setSelectedFile(file);
  }

  async function handleUpload() {
    if (!selectedFile || busy) return;
    setBusy(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append('file', selectedFile);
      const response = await fetch(uploadEndpoint, {
        method: 'POST',
        credentials: 'include',
        headers: await csrfHeaders(),
        body: formData,
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(typeof body?.error === 'string' ? body.error : 'Could not upload profile photo.');
        return;
      }
      const nextUrl = typeof body?.avatarUrl === 'string' ? body.avatarUrl : null;
      await onUpdated(nextUrl);
      notify.success({ title: 'Profile photo updated', message: 'Your new photo is now active across the app.' });
      onClose();
    } catch {
      setError('Could not connect to the server to upload your photo.');
    } finally {
      setBusy(false);
    }
  }

  async function handleRemove() {
    if (busy || !currentAvatarUrl) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(uploadEndpoint, {
        method: 'DELETE',
        credentials: 'include',
        headers: await csrfHeaders(),
      });
      if (!response.ok) {
        setError('Could not remove profile photo.');
        return;
      }
      await onUpdated(null);
      notify.success({ title: 'Profile photo removed', message: 'Reverted to account initials.' });
      onClose();
    } catch {
      setError('Could not connect to the server.');
    } finally {
      setBusy(false);
    }
  }

  const shownUrl = previewUrl ?? currentAvatarUrl ?? null;

  return (
    <div className="profile-photo-backdrop">
      <button
        type="button"
        className="profile-photo-scrim"
        aria-label="Close modal"
        tabIndex={-1}
        disabled={busy}
        onClick={onClose}
      />
      <div className="profile-photo-dialog" role="dialog" aria-modal="true" aria-labelledby="profile-photo-title">
        <header className="profile-photo-header">
          <div className="profile-photo-title-wrap">
            <Camera size={18} aria-hidden="true" />
            <h2 id="profile-photo-title">{title}</h2>
          </div>
          <button
            type="button"
            className="profile-photo-close"
            aria-label="Close"
            disabled={busy}
            onClick={onClose}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </header>

        <div className="profile-photo-body">
          <div className="profile-photo-preview-row">
            <UserAvatar
              name={displayName}
              email={email}
              avatarUrl={shownUrl}
              size={96}
              alt={displayName}
              className="profile-photo-preview-avatar"
            />
            <div className="profile-photo-preview-meta">
              <strong>{displayName}</strong>
              {email && <span>{email}</span>}
              <small>PNG, JPEG, or WebP · Max 2 MB</small>
            </div>
          </div>

          <button
            type="button"
            className={`profile-photo-dropzone${dragging ? ' is-dragging' : ''}`}
            disabled={busy}
            onClick={() => inputRef.current?.click()}
            onDragOver={(event) => {
              event.preventDefault();
              if (!busy) setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDragging(false);
              if (busy) return;
              validateAndSelect(event.dataTransfer.files?.[0]);
            }}
          >
            <Upload size={20} aria-hidden="true" />
            <span>
              {selectedFile ? selectedFile.name : 'Click to choose a photo or drag and drop here'}
            </span>
          </button>
          <input
            ref={inputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="shell-sr-only"
            tabIndex={-1}
            aria-label="Choose profile photo"
            onChange={(event) => {
              validateAndSelect(event.target.files?.[0]);
              event.target.value = '';
            }}
          />

          {error && (
            <p className="profile-photo-error" role="alert">
              {error}
            </p>
          )}
        </div>

        <footer className="profile-photo-footer">
          {currentAvatarUrl ? (
            <button
              type="button"
              className="profile-photo-remove-btn"
              disabled={busy}
              onClick={() => void handleRemove()}
            >
              <Trash2 size={15} aria-hidden="true" />
              <span>Remove photo</span>
            </button>
          ) : (
            <span />
          )}
          <div className="profile-photo-actions">
            <button
              type="button"
              className="button-secondary"
              disabled={busy}
              onClick={onClose}
            >
              Cancel
            </button>
            <button
              type="button"
              className="button-primary"
              disabled={busy || !selectedFile}
              onClick={() => void handleUpload()}
            >
              {busy ? 'Saving…' : 'Save photo'}
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
