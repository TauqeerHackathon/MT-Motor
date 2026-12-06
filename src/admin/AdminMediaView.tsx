import React, { useCallback, useEffect, useState } from 'react';
import { Trash2, Upload } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../services/api';
import type { MediaAsset, MediaFolder, MediaPermissionStatus } from '../types/domain';

const FOLDERS: MediaFolder[] = [
  'branding',
  'vehicles',
  'showroom',
  'banners',
  'videos',
  'social',
  'private-documents',
];

export function AdminMediaView() {
  const { auth, refreshBootstrap } = useApp();
  const [assets, setAssets] = useState<MediaAsset[]>([]);
  const [folderFilter, setFolderFilter] = useState<string>('all');
  const [uploadFolder, setUploadFolder] = useState<MediaFolder>('vehicles');
  const [altText, setAltText] = useState('');
  const [provenance, setProvenance] = useState('Dealership original photograph');
  const [permissionStatus, setPermissionStatus] = useState<MediaPermissionStatus>('approved');
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadAssets = useCallback(async () => {
    const res = await apiRequest<{ items: MediaAsset[] }>('/api/admin/media', { token: auth.token });
    setAssets(res.items);
  }, [auth.token]);

  useEffect(() => {
    void loadAssets();
  }, [loadAssets]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setMessage(null);
    setUploading(true);

    try {
      const base64Data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Failed reading file'));
        reader.readAsDataURL(file);
      });

      const res = await apiRequest<{ asset: MediaAsset; duplicateWarning: string | null }>(
        '/api/admin/media/upload',
        {
          method: 'POST',
          token: auth.token,
          body: {
            folder: uploadFolder,
            mimeType: file.type,
            originalName: file.name,
            base64Data,
            altText: altText || file.name,
            provenance,
            permissionStatus,
          },
        }
      );
      setMessage(
        `Uploaded ${res.asset.originalName} into ${res.asset.folder}/.${
          res.duplicateWarning ? ` Note: ${res.duplicateWarning}` : ''
        }`
      );
      setAltText('');
      await loadAssets();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handlePermissionChange = async (asset: MediaAsset, next: MediaPermissionStatus) => {
    await apiRequest(`/api/admin/media/${asset.id}`, {
      method: 'PATCH',
      token: auth.token,
      body: { permissionStatus: next },
    });
    await loadAssets();
  };

  const handleSetAsLogo = async (url: string) => {
    await apiRequest('/api/admin/settings', {
      method: 'PUT',
      token: auth.token,
      body: {
        branding: {
          mainLogoUrl: url,
          darkLogoUrl: url,
          mobileLogoUrl: url,
          officialLogoConfirmed: true,
        },
      },
    });
    await refreshBootstrap();
    setMessage('Updated official website logo across public and admin layouts.');
  };

  const handleDelete = async (id: string) => {
    await apiRequest(`/api/admin/media/${id}`, { method: 'DELETE', token: auth.token });
    await loadAssets();
  };

  const visible = assets.filter((a) => (folderFilter === 'all' ? true : a.folder === folderFilter));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#18232F]">Media Library &amp; Branding Assets</h1>
        <p className="text-xs text-[#64748B]">
          Validates file signature (JPEG, PNG, WebP, MP4, WebM up to 8 MB). Private documents are isolated from public static URLs. Never remove third-party watermarks or publish unapproved imagery.
        </p>
      </div>

      {/* Upload Box */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
        <div className="md:col-span-2">
          <label className="block text-xs font-medium text-[#18232F]">Folder</label>
          <select
            value={uploadFolder}
            onChange={(e) => setUploadFolder(e.target.value as MediaFolder)}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
          >
            {FOLDERS.map((f) => (
              <option key={f} value={f}>{f}/</option>
            ))}
          </select>
        </div>
        <div className="md:col-span-3">
          <label className="block text-xs font-medium text-[#18232F]">Alt Text</label>
          <input
            value={altText}
            onChange={(e) => setAltText(e.target.value)}
            placeholder="Describe vehicle or banner"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
          />
        </div>
        <div className="md:col-span-3">
          <label className="block text-xs font-medium text-[#18232F]">Provenance / Rights Source</label>
          <input
            value={provenance}
            onChange={(e) => setProvenance(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
          />
        </div>
        <div className="md:col-span-2">
          <label className="block text-xs font-medium text-[#18232F]">Rights Status</label>
          <select
            value={permissionStatus}
            onChange={(e) => setPermissionStatus(e.target.value as MediaPermissionStatus)}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
          >
            <option value="approved">Approved</option>
            <option value="unknown">Unknown</option>
            <option value="restricted">Restricted</option>
          </select>
        </div>
        <div className="md:col-span-2">
          <label className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#B51224] hover:bg-[#8F1020] rounded-lg cursor-pointer">
            <Upload className="h-3.5 w-3.5" />
            <span>{uploading ? 'Uploading...' : 'Select File'}</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"
              onChange={(e) => void handleFileChange(e)}
              className="hidden"
            />
          </label>
        </div>
      </div>

      {message && <p className="text-xs font-medium text-[#15803D]">{message}</p>}
      {error && <p className="text-xs font-medium text-[#B51224]">{error}</p>}

      {/* Folder Tabs */}
      <div className="flex flex-wrap gap-1.5">
        {['all', ...FOLDERS].map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFolderFilter(f)}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${
              folderFilter === f
                ? 'bg-[#18232F] text-white border-[#18232F]'
                : 'bg-white text-[#64748B] border-slate-200'
            }`}
          >
            {f === 'all' ? 'All Folders' : `${f}/`}
          </button>
        ))}
      </div>

      {/* Media Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {visible.map((a) => (
          <div key={a.id} className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
            <div className="h-44 bg-[#F7F8FA] flex items-center justify-center p-4 border-b border-slate-100">
              {a.publicUrl && a.mimeType.startsWith('image/') ? (
                <img
                  src={a.publicUrl}
                  alt={a.altText}
                  referrerPolicy="no-referrer"
                  className="max-h-full max-w-full object-contain"
                />
              ) : (
                <p className="text-xs font-mono text-[#64748B]">
                  {a.folder === 'private-documents' ? 'Private Document (Access Restricted)' : a.mimeType}
                </p>
              )}
            </div>
            <div className="p-4 flex-1 flex flex-col justify-between space-y-3 text-xs">
              <div>
                <p className="font-semibold text-[#18232F] truncate">{a.originalName}</p>
                <p className="text-[#64748B] font-mono text-[11px]">{a.storagePath}</p>
                <p className="mt-1 text-[#64748B]">{a.provenance}</p>
              </div>
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                <select
                  aria-label={`Rights for ${a.originalName}`}
                  value={a.permissionStatus}
                  onChange={(e) => void handlePermissionChange(a, e.target.value as MediaPermissionStatus)}
                  className="rounded border border-slate-200 px-2 py-1 text-xs bg-white"
                >
                  <option value="approved">Approved</option>
                  <option value="unknown">Unknown</option>
                  <option value="restricted">Restricted</option>
                </select>
                <div className="flex items-center gap-1.5">
                  {a.folder === 'branding' && a.publicUrl && (
                    <button
                      type="button"
                      onClick={() => void handleSetAsLogo(a.publicUrl!)}
                      className="px-2.5 py-1 rounded bg-[#18232F] text-white text-[11px] cursor-pointer"
                    >
                      Use as Logo
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label={`Delete ${a.originalName}`}
                    onClick={() => void handleDelete(a.id)}
                    className="p-1.5 text-[#B51224] hover:bg-red-50 rounded cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
