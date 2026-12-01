// CloneX Universal Login Modal — Thin wrapper around embed LoginModal
// Preserves the exported interface names for backward compatibility.
// All auth logic now lives in the embed module (LoginModal + AuthProvider).

import React from 'react';
import LoginModal from '../../embed/LoginModal';

export interface UniversalLoginRoutes {
  profile?: string;
  collections?: string;
  home?: string;
}

interface UniversalLoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  routes?: UniversalLoginRoutes;
  onNavigate?: (route: string) => void;
  /** Anchor position — legacy prop (embed modal uses dropdown positioning) */
  anchorPosition?: { top: number; right: number } | null;
}

export const UniversalLoginModal: React.FC<UniversalLoginModalProps> = ({
  isOpen,
  onClose,
}) => {
  return <LoginModal isOpen={isOpen} onClose={onClose} position="dropdown" />;
};

export default UniversalLoginModal;
