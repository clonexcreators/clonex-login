import {
  API_CONFIG,
  API_URL,
  NFTVerificationResponse,
} from '../config/api';

/**
 * AuthService — Trimmed API client for gm-login
 *
 * Auth lifecycle (nonce, verify, session, logout) is handled by the embed module's
 * apiClient.ts. This service only provides supplementary API calls that the
 * useGmAuth façade needs:
 *   - verifyNFTs(address) — rich NFT data for dashboard/profile/delegation
 *   - fetchProfile() — user profile data
 */
class AuthService {
  private getHeaders(): Record<string, string> {
    return {
      ...API_CONFIG.headers,
      'Origin': window.location.origin
    };
  }

  private async handleResponse<T>(response: Response): Promise<T> {
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({
        error: 'Unknown error',
        message: response.statusText
      }));

      throw new Error(errorData.message || `HTTP ${response.status}: ${response.statusText}`);
    }

    return response.json();
  }

  /**
   * Verify NFTs for a wallet address
   * Returns full NFT data: tokens, collections, breakdown, delegation info
   */
  async verifyNFTs(walletAddress: string): Promise<NFTVerificationResponse> {
    const response = await fetch(`${API_URL}/api/nft/verify/${walletAddress}`, {
      headers: this.getHeaders(),
      credentials: 'include'
    });

    return this.handleResponse<NFTVerificationResponse>(response);
  }

  /**
   * Fetch user profile data (displayName, avatar, bio, etc.)
   * Requires authenticated session (cookie-based)
   */
  async fetchProfile(): Promise<{
    success: boolean;
    profile?: {
      walletAddress: string;
      displayName: string | null;
      bio: string | null;
      avatar: {
        type: string | null;
        url: string | null;
        collectionId: string | null;
        tokenId: string | null;
        updatedAt: string | null;
      };
    };
    error?: string;
  }> {
    try {
      const response = await fetch(`${API_URL}/api/user/profile`, {
        headers: this.getHeaders(),
        credentials: 'include'
      });

      if (response.status === 401) {
        return { success: false, error: 'Not authenticated' };
      }

      const data = await this.handleResponse<any>(response);

      return {
        success: true,
        profile: {
          walletAddress: data.walletAddress,
          displayName: data.displayName,
          bio: data.bio,
          avatar: data.avatar
        }
      };
    } catch (err) {
      console.warn('Failed to fetch profile:', err);
      return { success: false, error: (err as Error).message };
    }
  }
}

// Export singleton instance
export const authService = new AuthService();

// Export class for testing
export { AuthService };
