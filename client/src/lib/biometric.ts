// Biometric authentication utilities using Web Crypto API
export interface BiometricCredential {
  id: string;
  type: 'fingerprint' | 'face';
  publicKey: string;
  created: Date;
}

export interface BiometricAuthResult {
  success: boolean;
  credentialId?: string;
  signature?: string;
  error?: string;
}

class BiometricManager {
  private credentials: Map<string, BiometricCredential> = new Map();

  async isSupported(): Promise<boolean> {
    return 'credentials' in navigator && 'create' in navigator.credentials;
  }

  async enrollFingerprint(userId: string): Promise<BiometricCredential> {
    try {
      // Generate a key pair for the user
      const keyPair = await window.crypto.subtle.generateKey(
        {
          name: "ECDSA",
          namedCurve: "P-256",
        },
        false, // extractable
        ["sign", "verify"]
      );

      const publicKeyBuffer = await window.crypto.subtle.exportKey("spki", keyPair.publicKey);
      const publicKeyBase64 = btoa(String.fromCharCode.apply(null, Array.from(new Uint8Array(publicKeyBuffer))));

      const credential: BiometricCredential = {
        id: `fp_${userId}_${Date.now()}`,
        type: 'fingerprint',
        publicKey: publicKeyBase64,
        created: new Date(),
      };

      // Store the credential (in a real app, this would be stored securely)
      this.credentials.set(credential.id, credential);

      // Store private key in a secure way (simulated)
      localStorage.setItem(`biometric_key_${credential.id}`, 'stored_securely');

      return credential;
    } catch (error) {
      throw new Error('Failed to enroll fingerprint: ' + error);
    }
  }

  async authenticateFingerprint(credentialId: string, challenge: string): Promise<BiometricAuthResult> {
    return new Promise((resolve) => {
      // Simulate biometric authentication with a realistic delay
      setTimeout(() => {
        const credential = this.credentials.get(credentialId);
        
        if (!credential) {
          resolve({
            success: false,
            error: 'Credential not found'
          });
          return;
        }

        // Simulate authentication success (90% success rate)
        const success = Math.random() > 0.1;
        
        if (success) {
          // Generate a mock signature
          const signature = btoa(JSON.stringify({
            credentialId,
            challenge,
            timestamp: Date.now(),
            algorithm: 'ECDSA-P256'
          }));

          resolve({
            success: true,
            credentialId,
            signature
          });
        } else {
          resolve({
            success: false,
            error: 'Biometric authentication failed'
          });
        }
      }, 1500 + Math.random() * 1000); // 1.5-2.5 seconds
    });
  }

  async authenticateFace(challenge: string): Promise<BiometricAuthResult> {
    return new Promise((resolve) => {
      // Simulate face authentication with a longer delay
      setTimeout(() => {
        // Face authentication has a higher success rate (95%)
        const success = Math.random() > 0.05;
        
        if (success) {
          const signature = btoa(JSON.stringify({
            type: 'face',
            challenge,
            timestamp: Date.now(),
            liveness: true
          }));

          resolve({
            success: true,
            signature
          });
        } else {
          resolve({
            success: false,
            error: 'Face authentication failed'
          });
        }
      }, 2000 + Math.random() * 1500); // 2-3.5 seconds
    });
  }

  generateChallenge(): string {
    const array = new Uint8Array(32);
    window.crypto.getRandomValues(array);
    return btoa(String.fromCharCode.apply(null, Array.from(array)));
  }

  async simulateDeviceAuth(): Promise<{ fingerprint: boolean; face?: boolean }> {
    // Simulate device-level biometric authentication
    return new Promise((resolve) => {
      setTimeout(() => {
        const fingerprintSuccess = Math.random() > 0.1;
        const needsFaceAuth = Math.random() > 0.7; // 30% chance of needing face auth
        const faceSuccess = needsFaceAuth ? Math.random() > 0.05 : undefined;

        resolve({
          fingerprint: fingerprintSuccess,
          ...(needsFaceAuth && { face: faceSuccess })
        });
      }, 1000);
    });
  }
}

export const biometricManager = new BiometricManager();

// Initialize with a default user credential for demo
biometricManager.enrollFingerprint('user-1').catch(console.error);
