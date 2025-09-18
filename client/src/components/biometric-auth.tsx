import { useState, useEffect } from 'react';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Fingerprint, User, Check, X, Loader2 } from 'lucide-react';
import { biometricManager, BiometricAuthResult } from '@/lib/biometric';
import { motion } from 'framer-motion';

export interface BiometricAuthProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (result: { fingerprint: boolean; face?: boolean; signatures: string[] }) => void;
  requiresFaceAuth?: boolean;
  amount?: string;
  recipient?: string;
}

type AuthStep = 'fingerprint' | 'face' | 'success' | 'error';

export function BiometricAuth({ 
  isOpen, 
  onClose, 
  onSuccess, 
  requiresFaceAuth = false,
  amount,
  recipient 
}: BiometricAuthProps) {
  const [currentStep, setCurrentStep] = useState<AuthStep>('fingerprint');
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [error, setError] = useState<string>('');
  const [signatures, setSignatures] = useState<string[]>([]);

  useEffect(() => {
    if (isOpen) {
      setCurrentStep('fingerprint');
      setError('');
      setSignatures([]);
    }
  }, [isOpen]);

  const handleFingerprintAuth = async () => {
    setIsAuthenticating(true);
    setError('');

    try {
      const challenge = biometricManager.generateChallenge();
      const result: BiometricAuthResult = await biometricManager.authenticateFingerprint(
        'fp_user-1_' + Date.now(), // Use stored credential ID in real app
        challenge
      );

      if (result.success && result.signature) {
        setSignatures([result.signature]);
        
        if (requiresFaceAuth) {
          setCurrentStep('face');
        } else {
          setCurrentStep('success');
          setTimeout(() => {
            onSuccess({
              fingerprint: true,
              signatures: [result.signature!]
            });
          }, 1500);
        }
      } else {
        setError(result.error || 'Authentication failed');
        setCurrentStep('error');
      }
    } catch (error) {
      setError('Biometric authentication unavailable');
      setCurrentStep('error');
    } finally {
      setIsAuthenticating(false);
    }
  };

  const handleFaceAuth = async () => {
    setIsAuthenticating(true);
    setError('');

    try {
      const challenge = biometricManager.generateChallenge();
      const result: BiometricAuthResult = await biometricManager.authenticateFace(challenge);

      if (result.success && result.signature) {
        setSignatures(prev => [...prev, result.signature!]);
        setCurrentStep('success');
        setTimeout(() => {
          onSuccess({
            fingerprint: true,
            face: true,
            signatures: [...signatures, result.signature!]
          });
        }, 1500);
      } else {
        setError(result.error || 'Face authentication failed');
        setCurrentStep('error');
      }
    } catch (error) {
      setError('Face authentication unavailable');
      setCurrentStep('error');
    } finally {
      setIsAuthenticating(false);
    }
  };

  const renderStep = () => {
    switch (currentStep) {
      case 'fingerprint':
        return (
          <div className="text-center space-y-6" data-testid="biometric-fingerprint-step">
            <motion.div
              className="w-20 h-20 bg-blue-100 dark:bg-blue-900/30 rounded-full flex items-center justify-center mx-auto biometric-pulse"
              animate={{ scale: [1, 1.1, 1] }}
              transition={{ duration: 2, repeat: Infinity }}
            >
              <Fingerprint className="w-8 h-8 text-blue-600 fingerprint-animation" />
            </motion.div>
            
            <div>
              <h3 className="text-xl font-bold mb-2">Authenticate with Fingerprint</h3>
              <p className="text-muted-foreground mb-4">
                Place your finger on the sensor to continue
              </p>
              
              {amount && recipient && (
                <div className="bg-blue-50 dark:bg-blue-900/20 p-4 rounded-lg mb-4">
                  <p className="text-sm font-medium">Amount: ₹{amount}</p>
                  <p className="text-sm text-muted-foreground">To: {recipient}</p>
                </div>
              )}
            </div>

            <div className="flex justify-center space-x-4">
              <Button variant="outline" onClick={onClose} data-testid="button-cancel-auth">
                Cancel
              </Button>
              <Button
                onClick={handleFingerprintAuth}
                disabled={isAuthenticating}
                data-testid="button-fingerprint-auth"
              >
                {isAuthenticating ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Authenticating...
                  </>
                ) : (
                  'Authenticate'
                )}
              </Button>
            </div>
          </div>
        );

      case 'face':
        return (
          <div className="text-center space-y-6" data-testid="biometric-face-step">
            <motion.div
              className="w-20 h-20 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center mx-auto biometric-pulse"
              animate={{ scale: [1, 1.1, 1] }}
              transition={{ duration: 2, repeat: Infinity }}
            >
              <User className="w-8 h-8 text-green-600" />
            </motion.div>
            
            <div>
              <h3 className="text-xl font-bold mb-2 text-green-600">Face Verification Required</h3>
              <p className="text-muted-foreground mb-4">
                Look at the camera for additional security verification
              </p>
              
              <div className="bg-yellow-50 dark:bg-yellow-900/20 p-3 rounded-lg text-sm text-yellow-800 dark:text-yellow-200">
                High-value transaction detected. Additional verification needed.
              </div>
            </div>

            <div className="flex justify-center space-x-4">
              <Button variant="outline" onClick={onClose} data-testid="button-cancel-face-auth">
                Cancel
              </Button>
              <Button
                onClick={handleFaceAuth}
                disabled={isAuthenticating}
                className="bg-green-600 hover:bg-green-700"
                data-testid="button-face-auth"
              >
                {isAuthenticating ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Verifying...
                  </>
                ) : (
                  'Verify Face'
                )}
              </Button>
            </div>
          </div>
        );

      case 'success':
        return (
          <div className="text-center space-y-6" data-testid="biometric-success-step">
            <motion.div
              className="w-20 h-20 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center mx-auto"
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ duration: 0.3 }}
            >
              <Check className="w-8 h-8 text-green-600" />
            </motion.div>
            
            <div>
              <h3 className="text-xl font-bold mb-2 text-green-600">Authentication Successful!</h3>
              <p className="text-muted-foreground mb-4">
                Your transaction is being processed
              </p>
              
              {amount && recipient && (
                <div className="bg-green-50 dark:bg-green-900/20 p-4 rounded-lg mb-4">
                  <div className="flex justify-between text-sm mb-2">
                    <span>Amount:</span>
                    <span className="font-semibold">₹{amount}</span>
                  </div>
                  <div className="flex justify-between text-sm mb-2">
                    <span>To:</span>
                    <span className="font-semibold">{recipient}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span>Transaction ID:</span>
                    <span className="font-semibold">BP{Math.random().toString().substr(2, 8)}</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        );

      case 'error':
        return (
          <div className="text-center space-y-6" data-testid="biometric-error-step">
            <div className="w-20 h-20 bg-red-100 dark:bg-red-900/30 rounded-full flex items-center justify-center mx-auto">
              <X className="w-8 h-8 text-red-600" />
            </div>
            
            <div>
              <h3 className="text-xl font-bold mb-2 text-red-600">Authentication Failed</h3>
              <p className="text-muted-foreground mb-4">{error}</p>
            </div>

            <div className="flex justify-center space-x-4">
              <Button variant="outline" onClick={onClose} data-testid="button-close-error">
                Close
              </Button>
              <Button onClick={() => setCurrentStep('fingerprint')} data-testid="button-retry-auth">
                Try Again
              </Button>
            </div>
          </div>
        );
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <motion.div
          key={currentStep}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
        >
          {renderStep()}
        </motion.div>
      </DialogContent>
    </Dialog>
  );
}
