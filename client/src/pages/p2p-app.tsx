import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { 
  ArrowUp, 
  ArrowDown, 
  Home, 
  History, 
  Settings, 
  Wifi, 
  Battery,
  User as UserIcon,
  Fingerprint
} from 'lucide-react';
import { PaymentModal } from '@/components/payment-modal';
import { useWebSocket } from '@/hooks/use-websocket';
import { useToast } from '@/hooks/use-toast';
import { apiRequest } from '@/lib/queryClient';
import type { User, Transaction } from '@shared/schema';

type Screen = 'home' | 'history' | 'settings';

export default function P2PApp() {
  const [currentScreen, setCurrentScreen] = useState<Screen>('home');
  const [showSendModal, setShowSendModal] = useState(false);
  const [showRequestModal, setShowRequestModal] = useState(false);
  const [currentUser] = useState<User>({
    id: 'user-1',
    username: 'johndoe',
    email: 'john@example.com',
    password: '',
    balance: '12450.00',
    fingerprintId: 'fp-john-123',
    faceId: 'face-john-456',
    biometricEnabled: true,
    twoFactorEnabled: false,
    createdAt: new Date(),
  });

  const { toast } = useToast();
  const queryClient = useQueryClient();

  // WebSocket connection for real-time updates
  useWebSocket(currentUser.id, undefined, 'user', {
    onMessage: (message) => {
      switch (message.type) {
        case 'payment_received':
          toast({
            title: 'Payment Received!',
            description: `You received ₹${message.transaction.amount} from ${message.fromUser?.username}`,
          });
          queryClient.invalidateQueries({ queryKey: ['/api/user', currentUser.id] });
          queryClient.invalidateQueries({ queryKey: ['/api/user', currentUser.id, 'transactions'] });
          break;
        case 'transaction_completed':
          toast({
            title: 'Payment Sent!',
            description: `Successfully sent ₹${message.transaction.amount}`,
          });
          queryClient.invalidateQueries({ queryKey: ['/api/user', currentUser.id] });
          queryClient.invalidateQueries({ queryKey: ['/api/user', currentUser.id, 'transactions'] });
          break;
      }
    }
  });

  // Fetch user data
  const { data: user } = useQuery({
    queryKey: ['/api/user', currentUser.id],
    initialData: currentUser,
  });

  // Fetch transactions
  const { data: transactions = [] } = useQuery<Transaction[]>({
    queryKey: ['/api/user', currentUser.id, 'transactions'],
  });

  // Send money mutation
  const sendMoneyMutation = useMutation({
    mutationFn: async (data: {
      amount: string;
      recipient: string;
      description?: string;
      biometricAuth: { fingerprint: boolean; face?: boolean; signatures: string[] };
    }) => {
      // First create the transaction
      const response = await apiRequest('POST', '/api/transaction/send', {
        fromUserId: currentUser.id,
        toUserId: 'user-2', // In real app, resolve recipient
        amount: data.amount,
        description: data.description,
        biometricMethod: data.biometricAuth.face ? 'fingerprint+face' : 'fingerprint'
      });

      const result = await response.json();

      // Complete the transaction
      await apiRequest('POST', '/api/transaction/complete', {
        transactionId: result.transaction.id,
        faceAuthComplete: data.biometricAuth.face || false
      });

      return result;
    },
    onSuccess: () => {
      setShowSendModal(false);
      toast({
        title: 'Payment Sent!',
        description: 'Your payment has been completed successfully.',
      });
    },
    onError: (error: any) => {
      toast({
        title: 'Payment Failed',
        description: error.message || 'Failed to send payment',
        variant: 'destructive',
      });
    }
  });

  const formatTime = (date: Date | string) => {
    const d = new Date(date);
    const now = new Date();
    const diffMs = now.getTime() - d.getTime();
    const diffHours = diffMs / (1000 * 60 * 60);

    if (diffHours < 1) return 'Just now';
    if (diffHours < 24) return `${Math.floor(diffHours)} hours ago`;
    if (diffHours < 48) return 'Yesterday';
    return d.toLocaleDateString();
  };

  const getTransactionIcon = (transaction: Transaction) => {
    if (transaction.fromUserId === currentUser.id) {
      return <ArrowUp className="w-4 h-4 text-red-500" />;
    }
    return <ArrowDown className="w-4 h-4 text-green-500" />;
  };

  const getTransactionAmount = (transaction: Transaction) => {
    const amount = parseFloat(transaction.amount);
    if (transaction.fromUserId === currentUser.id) {
      return `-₹${amount.toLocaleString()}`;
    }
    return `+₹${amount.toLocaleString()}`;
  };

  const getTransactionAmountColor = (transaction: Transaction) => {
    return transaction.fromUserId === currentUser.id ? 'text-red-600' : 'text-green-600';
  };

  const renderHomeScreen = () => (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="p-6 space-y-6"
    >
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Welcome back</h1>
          <p className="text-muted-foreground">{user?.username}</p>
        </div>
        <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center">
          <UserIcon className="w-6 h-6 text-primary" />
        </div>
      </div>

      {/* Balance Card */}
      <Card className="payment-card text-white border-0">
        <CardContent className="p-6">
          <p className="text-blue-100 text-sm mb-2">Available Balance</p>
          <h2 className="text-4xl font-bold mb-4" data-testid="text-balance">
            ₹{parseFloat(user?.balance || '0').toLocaleString()}
          </h2>
          <div className="flex justify-between items-center">
            <span className="text-blue-100 text-sm">BiPay Wallet</span>
            <Fingerprint className="w-6 h-6 text-blue-200" />
          </div>
        </CardContent>
      </Card>

      {/* Quick Actions */}
      <div className="grid grid-cols-2 gap-4">
        <Button
          onClick={() => setShowSendModal(true)}
          className="h-20 bg-blue-600 hover:bg-blue-700 text-white flex-col"
          data-testid="button-send-money"
        >
          <ArrowUp className="w-6 h-6 mb-2" />
          <span className="font-semibold">Send</span>
        </Button>
        <Button
          onClick={() => setShowRequestModal(true)}
          className="h-20 bg-green-600 hover:bg-green-700 text-white flex-col"
          data-testid="button-request-money"
        >
          <ArrowDown className="w-6 h-6 mb-2" />
          <span className="font-semibold">Request</span>
        </Button>
      </div>

      {/* Recent Transactions */}
      <div>
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-lg font-semibold">Recent Activity</h3>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setCurrentScreen('history')}
            data-testid="button-view-history"
          >
            View All
          </Button>
        </div>

        <div className="space-y-3">
          {transactions.slice(0, 3).map((transaction) => (
            <Card key={transaction.id} className="border">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                      transaction.fromUserId === currentUser.id 
                        ? 'bg-red-100 dark:bg-red-900/30' 
                        : 'bg-green-100 dark:bg-green-900/30'
                    }`}>
                      {getTransactionIcon(transaction)}
                    </div>
                    <div>
                      <p className="font-semibold" data-testid={`text-transaction-description-${transaction.id}`}>
                        {transaction.description || (transaction.type === 'p2p' ? 'P2P Transfer' : 'Merchant Payment')}
                      </p>
                      <p className="text-sm text-muted-foreground" data-testid={`text-transaction-time-${transaction.id}`}>
                        {formatTime(transaction.createdAt!)}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className={`font-semibold ${getTransactionAmountColor(transaction)}`} data-testid={`text-transaction-amount-${transaction.id}`}>
                      {getTransactionAmount(transaction)}
                    </p>
                    <Badge variant={transaction.status === 'completed' ? 'default' : 'secondary'}>
                      {transaction.status}
                    </Badge>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </motion.div>
  );

  const renderHistoryScreen = () => (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="p-6 space-y-6"
    >
      <div>
        <h2 className="text-xl font-bold mb-4">Transaction History</h2>
        
        <div className="space-y-3">
          {transactions.map((transaction) => (
            <Card key={transaction.id} className="border">
              <CardContent className="p-4">
                <div className="flex justify-between items-start mb-3">
                  <div className="flex items-center space-x-3">
                    <div className={`w-12 h-12 rounded-full flex items-center justify-center ${
                      transaction.fromUserId === currentUser.id 
                        ? 'bg-red-100 dark:bg-red-900/30' 
                        : 'bg-green-100 dark:bg-green-900/30'
                    }`}>
                      {getTransactionIcon(transaction)}
                    </div>
                    <div>
                      <p className="font-semibold">
                        {transaction.fromUserId === currentUser.id ? 'Payment Sent' : 'Payment Received'}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {transaction.description || (transaction.type === 'p2p' ? 'P2P Transfer' : 'Merchant Payment')}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className={`font-bold ${getTransactionAmountColor(transaction)}`}>
                      {getTransactionAmount(transaction)}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatTime(transaction.createdAt!)}
                    </p>
                  </div>
                </div>
                
                <Separator className="my-3" />
                
                <div className="flex justify-between items-center text-sm">
                  <span className="text-muted-foreground">
                    Transaction ID: {transaction.id.substr(0, 12)}...
                  </span>
                  <Badge variant={transaction.status === 'completed' ? 'default' : 'secondary'}>
                    {transaction.status}
                  </Badge>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </motion.div>
  );

  const renderSettingsScreen = () => (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="p-6 space-y-6"
    >
      <div>
        <h2 className="text-xl font-bold mb-6">Settings</h2>
        
        <div className="space-y-4">
          <Card>
            <CardContent className="p-4">
              <div className="flex justify-between items-center">
                <div>
                  <p className="font-semibold">Biometric Authentication</p>
                  <p className="text-sm text-muted-foreground">Use fingerprint and face ID</p>
                </div>
                <Badge variant="default">Enabled</Badge>
              </div>
            </CardContent>
          </Card>
          
          <Card>
            <CardContent className="p-4">
              <div className="flex justify-between items-center">
                <div>
                  <p className="font-semibold">Two-Factor Authentication</p>
                  <p className="text-sm text-muted-foreground">Additional security for high-value transactions</p>
                </div>
                <Badge variant="secondary">Disabled</Badge>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </motion.div>
  );

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-background dark:to-muted flex items-center justify-center p-4">
      <div className="mobile-frame">
        {/* Status Bar */}
        <div className="bg-gray-900 text-white px-4 py-2 flex justify-between items-center text-sm">
          <span>9:41</span>
          <span className="font-semibold">BiPay</span>
          <div className="flex space-x-2">
            <Wifi className="w-4 h-4" />
            <Battery className="w-4 h-4" />
          </div>
        </div>

        {/* Main Content */}
        <div className="flex-1 overflow-y-auto">
          {currentScreen === 'home' && renderHomeScreen()}
          {currentScreen === 'history' && renderHistoryScreen()}
          {currentScreen === 'settings' && renderSettingsScreen()}
        </div>

        {/* Bottom Navigation */}
        <div className="bg-card border-t border-border px-6 py-4">
          <div className="flex justify-around">
            <Button
              variant={currentScreen === 'home' ? 'default' : 'ghost'}
              size="sm"
              onClick={() => setCurrentScreen('home')}
              className="flex flex-col items-center space-y-1 h-auto py-2"
              data-testid="button-nav-home"
            >
              <Home className="w-5 h-5" />
              <span className="text-xs font-medium">Home</span>
            </Button>
            
            <Button
              variant={currentScreen === 'history' ? 'default' : 'ghost'}
              size="sm"
              onClick={() => setCurrentScreen('history')}
              className="flex flex-col items-center space-y-1 h-auto py-2"
              data-testid="button-nav-history"
            >
              <History className="w-5 h-5" />
              <span className="text-xs font-medium">History</span>
            </Button>
            
            <Button
              variant={currentScreen === 'settings' ? 'default' : 'ghost'}
              size="sm"
              onClick={() => setCurrentScreen('settings')}
              className="flex flex-col items-center space-y-1 h-auto py-2"
              data-testid="button-nav-settings"
            >
              <Settings className="w-5 h-5" />
              <span className="text-xs font-medium">Settings</span>
            </Button>
          </div>
        </div>
      </div>

      {/* Payment Modals */}
      <PaymentModal
        isOpen={showSendModal}
        onClose={() => setShowSendModal(false)}
        type="send"
        onSubmit={(data) => sendMoneyMutation.mutate(data)}
        isLoading={sendMoneyMutation.isPending}
      />

      <PaymentModal
        isOpen={showRequestModal}
        onClose={() => setShowRequestModal(false)}
        type="request"
        onSubmit={(data) => {
          console.log('Payment request:', data);
          setShowRequestModal(false);
          toast({
            title: 'Request Sent!',
            description: `Payment request for ₹${data.amount} sent successfully.`,
          });
        }}
      />
    </div>
  );
}
