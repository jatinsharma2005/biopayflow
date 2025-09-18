import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Separator } from '@/components/ui/separator';
import { Send, ArrowDown, Loader2 } from 'lucide-react';
import { BiometricAuth } from './biometric-auth';

export interface PaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  type: 'send' | 'request';
  onSubmit: (data: {
    amount: string;
    recipient: string;
    description?: string;
    biometricAuth: { fingerprint: boolean; face?: boolean; signatures: string[] };
  }) => void;
  isLoading?: boolean;
}

export function PaymentModal({ isOpen, onClose, type, onSubmit, isLoading }: PaymentModalProps) {
  const [amount, setAmount] = useState('');
  const [recipient, setRecipient] = useState('');
  const [description, setDescription] = useState('');
  const [showBiometric, setShowBiometric] = useState(false);
  const [requiresFaceAuth, setRequiresFaceAuth] = useState(false);

  const quickAmounts = ['500', '1000', '2000', '5000'];

  const handleSubmit = () => {
    if (!amount || !recipient) return;

    // Simulate risk assessment
    const amountNum = parseFloat(amount);
    const needsFaceAuth = amountNum > 3000 || Math.random() > 0.7;
    setRequiresFaceAuth(needsFaceAuth);
    setShowBiometric(true);
  };

  const handleBiometricSuccess = (authResult: { fingerprint: boolean; face?: boolean; signatures: string[] }) => {
    onSubmit({
      amount,
      recipient,
      description: description || undefined,
      biometricAuth: authResult
    });
    setShowBiometric(false);
    resetForm();
  };

  const resetForm = () => {
    setAmount('');
    setRecipient('');
    setDescription('');
    setShowBiometric(false);
    setRequiresFaceAuth(false);
  };

  const handleClose = () => {
    if (!isLoading) {
      resetForm();
      onClose();
    }
  };

  return (
    <>
      <Dialog open={isOpen && !showBiometric} onOpenChange={handleClose}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {type === 'send' ? (
                <>
                  <Send className="w-5 h-5" />
                  Send Money
                </>
              ) : (
                <>
                  <ArrowDown className="w-5 h-5" />
                  Request Money
                </>
              )}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-6">
            <div>
              <Label htmlFor="recipient">
                {type === 'send' ? 'Send To' : 'Request From'}
              </Label>
              <Input
                id="recipient"
                placeholder="Enter BiPay ID or scan fingerprint"
                value={recipient}
                onChange={(e) => setRecipient(e.target.value)}
                data-testid={`input-${type}-recipient`}
              />
            </div>

            <div>
              <Label htmlFor="amount">Amount</Label>
              <div className="relative">
                <span className="absolute left-3 top-3 text-xl font-semibold text-muted-foreground">
                  ₹
                </span>
                <Input
                  id="amount"
                  type="number"
                  placeholder="0.00"
                  className="pl-8 text-xl font-semibold"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  data-testid={`input-${type}-amount`}
                />
              </div>
            </div>

            <div className="grid grid-cols-4 gap-2">
              {quickAmounts.map((quickAmount) => (
                <Button
                  key={quickAmount}
                  variant="outline"
                  size="sm"
                  onClick={() => setAmount(quickAmount)}
                  data-testid={`button-quick-amount-${quickAmount}`}
                >
                  ₹{quickAmount}
                </Button>
              ))}
            </div>

            <div>
              <Label htmlFor="description">
                {type === 'send' ? 'Note (Optional)' : 'Reason'}
              </Label>
              <Textarea
                id="description"
                placeholder={type === 'send' ? 'Add a note' : "What's this for?"}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                data-testid={`input-${type}-description`}
              />
            </div>

            <Separator />

            <div className="flex gap-3">
              <Button
                variant="outline"
                onClick={handleClose}
                className="flex-1"
                disabled={isLoading}
                data-testid={`button-cancel-${type}`}
              >
                Cancel
              </Button>
              <Button
                onClick={handleSubmit}
                className="flex-1"
                disabled={!amount || !recipient || isLoading}
                data-testid={`button-${type}-continue`}
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Processing...
                  </>
                ) : type === 'send' ? (
                  'Continue with Biometric Auth'
                ) : (
                  'Send Request'
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <BiometricAuth
        isOpen={showBiometric}
        onClose={() => setShowBiometric(false)}
        onSuccess={handleBiometricSuccess}
        requiresFaceAuth={requiresFaceAuth}
        amount={amount}
        recipient={recipient}
      />
    </>
  );
}
