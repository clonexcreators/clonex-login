/**
 * CloneX Avatar Editor Modal
 * Combined modal for NFT selection and custom upload
 * Version: 1.0.0
 * Features:
 * - Tab-based UI: "Choose NFT" and "Upload Custom"
 * - Shows owned and delegated NFTs with badges
 * - Drag & drop custom upload
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { avatarService, AvatarOption, NFTAvatar } from '../../services/avatarService';
import { itemName } from '../../utils/nftLabel';

interface AvatarEditorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectNFT: (nft: NFTAvatar) => void;
  onUploadSuccess: (avatarUrl: string) => void;
  walletAddress: string;
  currentAvatarId?: string;
}

type TabType = 'nft' | 'upload';

export const AvatarEditorModal: React.FC<AvatarEditorModalProps> = ({
  isOpen,
  onClose,
  onSelectNFT,
  onUploadSuccess,
  walletAddress,
  currentAvatarId
}) => {
  const [activeTab, setActiveTab] = useState<TabType>('nft');

  // NFT Picker State
  const [avatars, setAvatars] = useState<AvatarOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [previewNFT, setPreviewNFT] = useState<NFTAvatar | null>(null);

  // Upload State
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Fetch NFTs when modal opens
  useEffect(() => {
    if (isOpen && walletAddress) {
      fetchAvatars();
    }
  }, [isOpen, walletAddress]);

  useEffect(() => {
    if (currentAvatarId) {
      setSelectedId(currentAvatarId);
    }
  }, [currentAvatarId]);

  const fetchAvatars = async () => {
    setLoading(true);
    setError(null);

    try {
      const options = await avatarService.getAvatarOptions(walletAddress);
      setAvatars(options);

      if (options.length === 0) {
        setError('No eligible NFTs found in your collection');
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load avatars');
      console.error('Avatar fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  // NFT Selection Handlers
  const handleNFTSelect = (avatar: AvatarOption) => {
    setSelectedId(avatar.id);
    setPreviewNFT(avatar.nft);
  };

  const handleNFTConfirm = () => {
    if (previewNFT) {
      onSelectNFT(previewNFT);
      handleClose();
    }
  };

  // Upload Handlers
  const handleFileSelect = (file: File) => {
    setError(null);

    try {
      const MAX_SIZE = 5 * 1024 * 1024; // 5MB
      const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

      if (file.size > MAX_SIZE) {
        throw new Error('File size exceeds 5MB limit');
      }

      if (!ALLOWED_TYPES.includes(file.type)) {
        throw new Error('Invalid file type. Please use JPG, PNG, or WebP');
      }

      if (previewUrl) {
        avatarService.revokePreviewURL(previewUrl);
      }

      const newPreviewUrl = avatarService.createPreviewURL(file);
      setSelectedFile(file);
      setPreviewUrl(newPreviewUrl);
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleDrag = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileSelect(e.dataTransfer.files[0]);
    }
  }, []);

  const handleUpload = async () => {
    if (!selectedFile) return;

    setUploading(true);
    setError(null);

    try {
      const response = await avatarService.uploadCustomAvatar(selectedFile);
      if (response.success && response.avatarUrl) {
        onUploadSuccess(response.avatarUrl);
        handleClose();
      } else {
        throw new Error(response.message || 'Upload failed');
      }
    } catch (err: any) {
      setError(err.message || 'Failed to upload avatar');
    } finally {
      setUploading(false);
    }
  };

  const handleClose = () => {
    setSelectedId(null);
    setPreviewNFT(null);
    setSelectedFile(null);
    if (previewUrl) {
      avatarService.revokePreviewURL(previewUrl);
      setPreviewUrl(null);
    }
    setError(null);
    setActiveTab('nft');
    onClose();
  };

  if (!isOpen) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black bg-opacity-50 z-40 transition-opacity"
        onClick={handleClose}
      />

      {/* Modal */}
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div
          className="bg-white rounded-2xl shadow-lg max-w-4xl w-full max-h-[90vh] overflow-hidden border border-[var(--lux-border)]"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between p-6 border-b-2 border-[#1C1C1C]">
            <div>
              <h2 className="text-xl font-semibold text-black">Edit Profile Picture</h2>
              <p className="text-sm text-[var(--lux-text-muted)]">Choose from your NFTs or upload a custom image</p>
            </div>
            <button
              onClick={handleClose}
              className="p-2 hover:bg-[var(--lux-surface)] rounded-full transition-colors"
              aria-label="Close modal"
            >
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* Tabs */}
          <div className="flex border-b-2 border-[var(--lux-border)]">
            <button
              onClick={() => setActiveTab('nft')}
              className={`flex-1 px-6 py-4 font-bold text-sm transition-all ${
                activeTab === 'nft'
                  ? 'bg-[#FF5AF7] text-black border-b border-[var(--lux-border)]'
                  : 'bg-gray-50 text-[var(--lux-text-muted)] hover:bg-[var(--lux-surface)]'
              }`}
            >
              <span className="flex items-center justify-center gap-2">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
                Choose NFT
              </span>
            </button>
            <button
              onClick={() => setActiveTab('upload')}
              className={`flex-1 px-6 py-4 font-bold text-sm transition-all ${
                activeTab === 'upload'
                  ? 'bg-[#FF5AF7] text-black border-b border-[var(--lux-border)]'
                  : 'bg-gray-50 text-[var(--lux-text-muted)] hover:bg-[var(--lux-surface)]'
              }`}
            >
              <span className="flex items-center justify-center gap-2">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                </svg>
                Upload Custom
              </span>
            </button>
          </div>

          {/* Content */}
          <div className="p-6 overflow-y-auto" style={{ maxHeight: 'calc(90vh - 200px)' }}>
            {/* NFT Tab */}
            {activeTab === 'nft' && (
              <div>
                {loading ? (
                  <div className="flex items-center justify-center py-12">
                    <div className="animate-spin rounded-full h-10 w-10 border border-[#FF5AF7] border-t-transparent"></div>
                  </div>
                ) : error && avatars.length === 0 ? (
                  <div className="text-center py-12">
                    <p className="text-[var(--lux-text-muted)] mb-4">{error}</p>
                    <button
                      onClick={fetchAvatars}
                      className="px-4 py-2 bg-[var(--lux-surface)] hover:bg-gray-200 rounded-xl text-sm font-bold transition-colors"
                    >
                      Retry
                    </button>
                  </div>
                ) : (
                  <>
                    {/* NFT Grid */}
                    <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-3 mb-6">
                      {avatars.map((avatar) => {
                        const isDelegated = avatar.nft.ownershipType === 'delegated';
                        return (
                        <button
                          key={avatar.id}
                          onClick={() => handleNFTSelect(avatar)}
                          className={`relative aspect-square rounded-xl overflow-hidden border-3 transition-all ${
                            selectedId === avatar.id
                              ? 'border-[#FF5AF7] ring-2 ring-[#FF5AF7] ring-offset-2 scale-105'
                              : 'border-[var(--lux-border)] hover:border-[var(--lux-border)]'
                          }`}
                        >
                          <img
                            src={avatar.thumbnailUrl || avatar.url}
                            alt={avatar.nft.displayName || avatar.nft.collection}
                            className="w-full h-full object-cover"
                            loading="lazy"
                          />
                          {/* Owned/Delegated Badge */}
                          <div className={`absolute top-1 right-1 px-1.5 py-0.5 rounded text-[10px] font-bold ${
                            isDelegated
                              ? 'bg-blue-500 text-white'
                              : 'bg-green-500 text-white'
                          }`}>
                            {isDelegated ? 'DELEGATED' : 'OWNED'}
                          </div>
                          {/* Collection badge */}
                          <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/70 to-transparent p-2">
                            <p className="text-white text-[10px] font-bold truncate">
                              {itemName(avatar.nft)}
                            </p>
                          </div>
                          {/* Selection checkmark */}
                          {selectedId === avatar.id && (
                            <div className="absolute top-1 left-1 bg-[#FF5AF7] rounded-full p-1">
                              <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                              </svg>
                            </div>
                          )}
                        </button>
                      );
                      })}
                    </div>

                    {/* Preview & Confirm */}
                    {previewNFT && (
                      <div className="flex items-center gap-4 p-4 bg-gray-50 rounded-xl border-2 border-[var(--lux-border)]">
                        <img
                          src={previewNFT.image || previewNFT.imageFull || ''}
                          alt="Selected NFT"
                          className="w-16 h-16 rounded-full object-cover border border-[var(--lux-border)]"
                        />
                        <div className="flex-1">
                          <p className="font-bold text-black">{itemName(previewNFT)}</p>
                          <p className="text-sm text-[var(--lux-text-muted)]">
                            {previewNFT.ownershipType === 'delegated' ? 'Delegated NFT' : 'Owned NFT'}
                          </p>
                        </div>
                        <button
                          onClick={handleNFTConfirm}
                          className="px-6 py-3 bg-[#FF5AF7] text-black font-bold rounded-xl hover:bg-[#e050e0] transition-colors border border-[var(--lux-border)]"
                        >
                          Set as Avatar
                        </button>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            {/* Upload Tab */}
            {activeTab === 'upload' && (
              <div>
                {/* Drop Zone */}
                <div
                  className={`relative border-3 border-dashed rounded-2xl p-8 text-center transition-all ${
                    dragActive
                      ? 'border-[#FF5AF7] bg-pink-50'
                      : 'border-gray-300 hover:border-[var(--lux-border)]'
                  }`}
                  onDragEnter={handleDrag}
                  onDragLeave={handleDrag}
                  onDragOver={handleDrag}
                  onDrop={handleDrop}
                >
                  {previewUrl ? (
                    <div className="flex flex-col items-center">
                      <img
                        src={previewUrl}
                        alt="Preview"
                        className="w-32 h-32 rounded-full object-cover border border-[#1C1C1C] mb-4"
                      />
                      <p className="text-sm font-medium text-[var(--lux-text-muted)] mb-2">{selectedFile?.name}</p>
                      <button
                        onClick={() => {
                          setSelectedFile(null);
                          if (previewUrl) avatarService.revokePreviewURL(previewUrl);
                          setPreviewUrl(null);
                        }}
                        className="text-sm text-red-500 hover:text-red-700 font-medium"
                      >
                        Remove
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="w-16 h-16 mx-auto mb-4 bg-[var(--lux-surface)] rounded-full flex items-center justify-center">
                        <svg className="w-8 h-8 text-[var(--lux-text-muted)]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                        </svg>
                      </div>
                      <p className="text-[var(--lux-text-muted)] font-medium mb-2">
                        Drag & drop an image here, or click to browse
                      </p>
                      <p className="text-sm text-[var(--lux-text-muted)]">
                        JPG, PNG, or WebP • Max 5MB
                      </p>
                    </>
                  )}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/jpg,image/png,image/webp"
                    onChange={(e) => e.target.files?.[0] && handleFileSelect(e.target.files[0])}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  />
                </div>

                {/* Error */}
                {error && activeTab === 'upload' && (
                  <div className="mt-4 p-3 bg-red-50 border border-[var(--lux-border)] rounded-xl text-red-700 text-sm">
                    {error}
                  </div>
                )}

                {/* Upload Button */}
                {selectedFile && (
                  <div className="mt-6 flex justify-end">
                    <button
                      onClick={handleUpload}
                      disabled={uploading}
                      className="px-6 py-3 bg-[#FF5AF7] text-black font-bold rounded-xl hover:bg-[#e050e0] transition-colors disabled:opacity-50 disabled:cursor-not-allowed border border-[var(--lux-border)] flex items-center gap-2"
                    >
                      {uploading ? (
                        <>
                          <div className="animate-spin rounded-full h-4 w-4 border-2 border-[var(--lux-border)] border-t-transparent"></div>
                          Uploading...
                        </>
                      ) : (
                        'Upload & Set Avatar'
                      )}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
};

export default AvatarEditorModal;
