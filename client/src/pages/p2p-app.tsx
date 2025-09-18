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
  Fingerprint,
  TrendingUp,
  Shield,
  Clock,
  CheckCircle,
  AlertCircle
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
      return <ArrowUp className="w-5 h-5 text-red-500 dark:text-red-400" />;
    }
    return <ArrowDown className="w-5 h-5 text-green-500 dark:text-green-400" />;
  };

  const getTransactionAmount = (transaction: Transaction) => {
    const amount = parseFloat(transaction.amount);
    if (transaction.fromUserId === currentUser.id) {
      return `-₹${amount.toLocaleString()}`;
    }
    return `+₹${amount.toLocaleString()}`;
  };

  const getTransactionAmountColor = (transaction: Transaction) => {
    return transaction.fromUserId === currentUser.id ? 'text-red-500 dark:text-red-400' : 'text-green-500 dark:text-green-400';
  };

  const renderHomeScreen = () => (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="p-6 space-y-8 animate-fade-in"
    >
      {/* Header */}
      <div className="flex justify-between items-center">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold text-gradient">Welcome back</h1>
          <p className="text-muted-foreground font-medium">@{user?.username}</p>
        </div>
        <div className="relative">
          <div className="w-14 h-14 bg-gradient-to-br from-primary/20 to-purple-500/20 rounded-2xl flex items-center justify-center backdrop-blur-sm border border-primary/20">
            <UserIcon className="w-7 h-7 text-primary" />
          </div>
          <div className="absolute -top-1 -right-1 w-4 h-4 bg-success rounded-full border-2 border-white dark:border-card animate-bounce-subtle" />
        </div>
      </div>

      {/* Enhanced Balance Card */}
      <Card className="balance-card text-white border-0 relative overflow-hidden">
        <CardContent className="p-8">
          <div className="flex justify-between items-start mb-6">
            <div className="space-y-2">
              <p className="text-white/80 text-sm font-medium tracking-wide uppercase">Available Balance</p>
              <h2 className="text-5xl font-black tracking-tight" data-testid="text-balance">
                ₹{parseFloat(user?.balance || '0').toLocaleString()}
              </h2>
            </div>
            <div className="glass-morphism rounded-full p-3">
              <TrendingUp className="w-6 h-6 text-white" />
            </div>
          </div>
          
          <div className="flex justify-between items-center">
            <div className="flex items-center space-x-2">
              <Shield className="w-4 h-4 text-white/80" />
              <span className="text-white/90 text-sm font-medium">BiPay Secured</span>
            </div>
            <div className="flex items-center space-x-2">
              <Fingerprint className="w-5 h-5 text-white/80" />
              <span className="text-white/80 text-xs">Biometric Protected</span>
            </div>
          </div>
          
          {/* Decorative elements */}
          <div className="absolute top-4 right-4 w-32 h-32 bg-white/5 rounded-full -translate-y-8 translate-x-8" />
          <div className="absolute bottom-4 left-4 w-20 h-20 bg-white/5 rounded-full translate-y-4 -translate-x-4" />
        </CardContent>
      </Card>

      {/* Enhanced Quick Actions */}
      <div className="grid grid-cols-2 gap-6">
        <Button
          onClick={() => setShowSendModal(true)}
          className="btn-primary h-24 flex-col space-y-2 rounded-2xl"
          data-testid="button-send-money"
        >
          <div className="bg-white/20 rounded-xl p-2">
            <ArrowUp className="w-6 h-6" />
          </div>
          <span className="font-bold text-base">Send Money</span>
        </Button>
        <Button
          onClick={() => setShowRequestModal(true)}
          className="btn-secondary h-24 flex-col space-y-2 rounded-2xl"
          data-testid="button-request-money"
        >
          <div className="bg-white/20 rounded-xl p-2">
            <ArrowDown className="w-6 h-6" />
          </div>
          <span className="font-bold text-base">Request</span>
        </Button>
      </div>

      {/* Enhanced Recent Transactions */}
      <div className="space-y-4">
        <div className="flex justify-between items-center">
          <div>
            <h3 className="text-xl font-bold text-foreground">Recent Activity</h3>
            <p className="text-sm text-muted-foreground">Your latest transactions</p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setCurrentScreen('history')}
            className="rounded-lg border-gradient"
            data-testid="button-view-history"
          >
            View All
          </Button>
        </div>

        <div className="space-y-3">
          {transactions.slice(0, 3).map((transaction, index) => (
            <motion.div
              key={transaction.id}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: index * 0.1 }}
            >
              <Card className="transaction-card">
                <CardContent className="p-5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-4">
                      <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${
                        transaction.fromUserId === currentUser.id 
                          ? 'bg-gradient-to-br from-red-100 to-red-200 dark:from-red-900/30 dark:to-red-800/20' 
                          : 'bg-gradient-to-br from-green-100 to-green-200 dark:from-green-900/30 dark:to-green-800/20'
                      }`}>
                        {getTransactionIcon(transaction)}
                      </div>
                      <div className="space-y-1">
                        <p className="font-semibold text-foreground" data-testid={`text-transaction-description-${transaction.id}`}>
                          {transaction.description || (transaction.type === 'p2p' ? 'P2P Transfer' : 'Merchant Payment')}
                        </p>
                        <div className="flex items-center space-x-2">
                          <Clock className="w-3 h-3 text-muted-foreground" />
                          <p className="text-sm text-muted-foreground" data-testid={`text-transaction-time-${transaction.id}`}>
                            {formatTime(transaction.createdAt!)}
                          </p>
                        </div>
                      </div>
                    </div>
                    <div className="text-right space-y-2">
                      <p className={`font-bold text-lg ${getTransactionAmountColor(transaction)}`} data-testid={`text-transaction-amount-${transaction.id}`}>
                        {getTransactionAmount(transaction)}
                      </p>
                      <div className={`status-indicator ${
                        transaction.status === 'completed' ? 'status-completed' : 
                        transaction.status === 'pending' ? 'status-pending' : 'status-failed'
                      }`}>
                        {transaction.status === 'completed' && <CheckCircle className="w-3 h-3" />}
                        {transaction.status === 'pending' && <Clock className="w-3 h-3" />}
                        {transaction.status === 'failed' && <AlertCircle className="w-3 h-3" />}
                        {transaction.status}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>
      </div>
    </motion.div>
  );

  const renderHistoryScreen = () => (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="p-6 space-y-6 animate-fade-in"
    >
      <div className="space-y-4">
        <div className="text-center pb-4">
          <h2 className="text-2xl font-bold text-gradient mb-2">Transaction History</h2>
          <p className="text-muted-foreground">All your BiPay transactions</p>
        </div>
        
        {/* Summary Stats */}
        <div className="grid grid-cols-2 gap-4 mb-6">
          <div className="metric-card text-center">
            <p className="text-2xl font-bold text-success">
              +₹{transactions.filter(t => t.fromUserId !== currentUser.id && t.status === 'completed')
                .reduce((sum, t) => sum + parseFloat(t.amount), 0).toLocaleString()}
            </p>
            <p className="text-xs text-muted-foreground mt-1">Total Received</p>
          </div>
          <div className="metric-card text-center">
            <p className="text-2xl font-bold text-destructive">
              -₹{transactions.filter(t => t.fromUserId === currentUser.id && t.status === 'completed')
                .reduce((sum, t) => sum + parseFloat(t.amount), 0).toLocaleString()}
            </p>
            <p className="text-xs text-muted-foreground mt-1">Total Sent</p>
          </div>
        </div>
        
        <div className="space-y-3">
          {transactions.map((transaction, index) => (
            <motion.div
              key={transaction.id}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: index * 0.05 }}
            >
              <Card className="transaction-card">
                <CardContent className="p-5">
                  <div className="flex justify-between items-start mb-4">
                    <div className="flex items-center space-x-4">
                      <div className={`w-14 h-14 rounded-2xl flex items-center justify-center ${
                        transaction.fromUserId === currentUser.id 
                          ? 'bg-gradient-to-br from-red-100 to-red-200 dark:from-red-900/30 dark:to-red-800/20' 
                          : 'bg-gradient-to-br from-green-100 to-green-200 dark:from-green-900/30 dark:to-green-800/20'
                      }`}>
                        {getTransactionIcon(transaction)}
                      </div>
                      <div className="space-y-1">
                        <p className="font-bold text-foreground">
                          {transaction.fromUserId === currentUser.id ? 'Payment Sent' : 'Payment Received'}
                        </p>
                        <p className="text-sm text-muted-foreground font-medium">
                          {transaction.description || (transaction.type === 'p2p' ? 'P2P Transfer' : 'Merchant Payment')}
                        </p>
                        <div className="flex items-center space-x-2 mt-2">
                          <Clock className="w-3 h-3 text-muted-foreground" />
                          <p className="text-xs text-muted-foreground">
                            {formatTime(transaction.createdAt!)}
                          </p>
                        </div>
                      </div>
                    </div>
                    <div className="text-right space-y-2">
                      <p className={`font-black text-xl ${getTransactionAmountColor(transaction)}`}>
                        {getTransactionAmount(transaction)}
                      </p>
                      <div className={`status-indicator ${
                        transaction.status === 'completed' ? 'status-completed' : 
                        transaction.status === 'pending' ? 'status-pending' : 'status-failed'
                      }`}>
                        {transaction.status === 'completed' && <CheckCircle className="w-3 h-3" />}
                        {transaction.status === 'pending' && <Clock className="w-3 h-3" />}
                        {transaction.status === 'failed' && <AlertCircle className="w-3 h-3" />}
                        {transaction.status}
                      </div>
                    </div>
                  </div>
                  
                  <Separator className="my-4" />
                  
                  <div className="flex justify-between items-center">
                    <div className="flex items-center space-x-2">
                      <div className="w-6 h-6 bg-muted rounded-full flex items-center justify-center">
                        <span className="text-xs font-mono">#</span>
                      </div>
                      <span className="text-xs text-muted-foreground font-mono">
                        {transaction.id.substr(0, 12)}...
                      </span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>
      </div>
    </motion.div>
  );

  const renderSettingsScreen = () => (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="p-6 space-y-8 animate-fade-in"
    >
      <div className="text-center pb-4">
        <h2 className="text-2xl font-bold text-gradient mb-2">Security Settings</h2>
        <p className="text-muted-foreground">Manage your BiPay security preferences</p>
      </div>
      
      {/* User Profile Card */}
      <Card className="merchant-card">
        <CardContent className="p-6">
          <div className="flex items-center space-x-4">
            <div className="w-16 h-16 bg-gradient-to-br from-primary/20 to-purple-500/20 rounded-3xl flex items-center justify-center">
              <UserIcon className="w-8 h-8 text-primary" />
            </div>
            <div className="space-y-1">
              <h3 className="text-lg font-bold text-foreground">@{user?.username}</h3>
              <p className="text-sm text-muted-foreground">{user?.email}</p>
              <div className="flex items-center space-x-2 mt-2">
                <div className="w-2 h-2 bg-success rounded-full" />
                <span className="text-xs text-success font-medium">Account Verified</span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
      
      {/* Security Settings */}
      <div className="space-y-4">
        <Card className="merchant-card">
          <CardContent className="p-5">
            <div className="flex justify-between items-center">
              <div className="flex items-center space-x-4">
                <div className="w-12 h-12 bg-gradient-to-br from-success/20 to-green-400/10 rounded-2xl flex items-center justify-center">
                  <Fingerprint className="w-6 h-6 text-success" />
                </div>
                <div className="space-y-1">
                  <p className="font-bold text-foreground">Biometric Authentication</p>
                  <p className="text-sm text-muted-foreground">Fingerprint and Face ID protection</p>
                </div>
              </div>
              <div className="status-indicator status-completed">
                <CheckCircle className="w-3 h-3" />
                Enabled
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card className="merchant-card">
          <CardContent className="p-5">
            <div className="flex justify-between items-center">
              <div className="flex items-center space-x-4">
                <div className="w-12 h-12 bg-gradient-to-br from-warning/20 to-yellow-400/10 rounded-2xl flex items-center justify-center">
                  <Shield className="w-6 h-6 text-warning" />
                </div>
                <div className="space-y-1">
                  <p className="font-bold text-foreground">Two-Factor Authentication</p>
                  <p className="text-sm text-muted-foreground">SMS verification for high-value transactions</p>
                </div>
              </div>
              <div className="status-indicator status-pending">
                <Clock className="w-3 h-3" />
                Disabled
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card className="merchant-card">
          <CardContent className="p-5">
            <div className="flex justify-between items-center">
              <div className="flex items-center space-x-4">
                <div className="w-12 h-12 bg-gradient-to-br from-primary/20 to-blue-400/10 rounded-2xl flex items-center justify-center">
                  <Shield className="w-6 h-6 text-primary" />
                </div>
                <div className="space-y-1">
                  <p className="font-bold text-foreground">Transaction Limits</p>
                  <p className="text-sm text-muted-foreground">Daily limit: ₹50,000</p>
                </div>
              </div>
              <Button variant="outline" size="sm" className="rounded-lg">
                Modify
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
      
      {/* Quick Actions */}
      <div className="space-y-3 pt-4">
        <Button className="w-full btn-primary rounded-2xl h-14 font-bold">
          Update Security Settings
        </Button>
        <Button variant="outline" className="w-full rounded-2xl h-12 border-destructive text-destructive hover:bg-destructive hover:text-white">
          Sign Out
        </Button>
      </div>
    </motion.div>
  );

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-100 dark:from-background dark:via-muted/50 dark:to-card/50 flex items-center justify-center p-4">
      <div className="mobile-frame">
        {/* Enhanced Status Bar */}
        <div className="bg-gradient-to-r from-gray-900 to-gray-800 text-white px-6 py-3 flex justify-between items-center">
          <span className="font-mono font-medium">9:41</span>
          <div className="flex items-center space-x-2">
            <div className="w-2 h-2 bg-primary rounded-full animate-pulse" />
            <span className="font-bold tracking-wide">BiPay</span>
          </div>
          <div className="flex items-center space-x-3">
            <Wifi className="w-4 h-4 text-green-400" />
            <Battery className="w-4 h-4 text-green-400" />
            <span className="text-xs font-mono">100%</span>
          </div>
        </div>

        {/* Main Content */}
        <div className="flex-1 overflow-y-auto">
          {currentScreen === 'home' && renderHomeScreen()}
          {currentScreen === 'history' && renderHistoryScreen()}
          {currentScreen === 'settings' && renderSettingsScreen()}
        </div>

        {/* Enhanced Bottom Navigation */}
        <div className="bg-card/95 backdrop-blur-md border-t border-border/50 px-6 py-4">
          <div className="flex justify-around items-center">
            <Button
              variant={currentScreen === 'home' ? 'default' : 'ghost'}
              size="sm"
              onClick={() => setCurrentScreen('home')}
              className={`flex flex-col items-center space-y-1 h-auto py-3 px-4 rounded-2xl transition-all ${
                currentScreen === 'home' 
                  ? 'bg-primary text-primary-foreground shadow-lg transform scale-105' 
                  : 'hover:bg-accent/50'
              }`}
              data-testid="button-nav-home"
            >
              <Home className="w-5 h-5" />
              <span className="text-xs font-semibold">Home</span>
            </Button>
            
            <Button
              variant={currentScreen === 'history' ? 'default' : 'ghost'}
              size="sm"
              onClick={() => setCurrentScreen('history')}
              className={`flex flex-col items-center space-y-1 h-auto py-3 px-4 rounded-2xl transition-all ${
                currentScreen === 'history' 
                  ? 'bg-primary text-primary-foreground shadow-lg transform scale-105' 
                  : 'hover:bg-accent/50'
              }`}
              data-testid="button-nav-history"
            >
              <History className="w-5 h-5" />
              <span className="text-xs font-semibold">History</span>
            </Button>
            
            <Button
              variant={currentScreen === 'settings' ? 'default' : 'ghost'}
              size="sm"
              onClick={() => setCurrentScreen('settings')}
              className={`flex flex-col items-center space-y-1 h-auto py-3 px-4 rounded-2xl transition-all ${
                currentScreen === 'settings' 
                  ? 'bg-primary text-primary-foreground shadow-lg transform scale-105' 
                  : 'hover:bg-accent/50'
              }`}
              data-testid="button-nav-settings"
            >
              <Settings className="w-5 h-5" />
              <span className="text-xs font-semibold">Settings</span>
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
