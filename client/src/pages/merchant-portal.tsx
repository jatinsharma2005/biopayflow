import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { 
  Store, 
  Bell, 
  TrendingUp, 
  RefreshCw, 
  CheckCircle, 
  Clock,
  Fingerprint,
  User as UserIcon,
  Loader2,
  CreditCard,
  BarChart3,
  DollarSign,
  Activity,
  Shield,
  AlertCircle,
  Zap,
  ArrowRight
} from 'lucide-react';
import { useWebSocket } from '@/hooks/use-websocket';
import { useToast } from '@/hooks/use-toast';
import { apiRequest } from '@/lib/queryClient';
import type { Merchant, Transaction } from '@shared/schema';

type PaymentState = 'idle' | 'waiting' | 'processing' | 'success' | 'error';

export default function MerchantPortal() {
  const [currentMerchant] = useState<Merchant>({
    id: 'merchant-1',
    name: 'Tech Store',
    email: 'store@techstore.com',
    password: '',
    businessName: 'Tech Store Inc.',
    businessType: 'Electronics',
    balance: '45250.00',
    createdAt: new Date(),
  });

  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentDescription, setPaymentDescription] = useState('');
  const [paymentState, setPaymentState] = useState<PaymentState>('idle');
  const [currentTransaction, setCurrentTransaction] = useState<Transaction | null>(null);

  const { toast } = useToast();
  const queryClient = useQueryClient();

  // WebSocket connection for real-time updates
  useWebSocket(undefined, currentMerchant.id, 'merchant', {
    onMessage: (message) => {
      switch (message.type) {
        case 'payment_received':
          setPaymentState('success');
          setCurrentTransaction(message.transaction);
          toast({
            title: 'Payment Received!',
            description: `Received ₹${message.transaction.amount} from customer`,
          });
          queryClient.invalidateQueries({ queryKey: ['/api/merchant', currentMerchant.id, 'transactions'] });
          break;
      }
    }
  });

  // Fetch merchant transactions
  const { data: transactions = [] } = useQuery<Transaction[]>({
    queryKey: ['/api/merchant', currentMerchant.id, 'transactions'],
  });

  // Initiate payment mutation
  const initiatePaymentMutation = useMutation({
    mutationFn: async (data: { amount: string; description: string }) => {
      const response = await apiRequest('POST', '/api/merchant/payment/initiate', {
        merchantId: currentMerchant.id,
        amount: data.amount,
        description: data.description
      });
      return response.json();
    },
    onSuccess: (data) => {
      setCurrentTransaction(data.transaction);
      setPaymentState('waiting');

      // Simulate customer authentication after 3 seconds
      setTimeout(() => {
        setPaymentState('processing');
        
        // Complete the payment after processing
        setTimeout(() => {
          completePaymentMutation.mutate({
            transactionId: data.transaction.id,
            userId: 'user-1', // In real app, this would come from customer scan/input
            requiresFaceAuth: data.requiresFaceAuth
          });
        }, 2000);
      }, 3000);
    },
    onError: (error: any) => {
      setPaymentState('error');
      toast({
        title: 'Payment Failed',
        description: error.message,
        variant: 'destructive',
      });
    }
  });

  // Complete payment mutation
  const completePaymentMutation = useMutation({
    mutationFn: async (data: { transactionId: string; userId: string; requiresFaceAuth: boolean }) => {
      const response = await apiRequest('POST', '/api/merchant/payment/complete', {
        transactionId: data.transactionId,
        userId: data.userId,
        biometricMethod: data.requiresFaceAuth ? 'fingerprint+face' : 'fingerprint',
        faceAuthComplete: data.requiresFaceAuth
      });
      return response.json();
    }
  });

  const quickAmounts = ['100', '500', '1000', '2000'];

  const handleAcceptPayment = () => {
    if (!paymentAmount || parseFloat(paymentAmount) <= 0) {
      toast({
        title: 'Invalid Amount',
        description: 'Please enter a valid amount',
        variant: 'destructive',
      });
      return;
    }

    initiatePaymentMutation.mutate({
      amount: paymentAmount,
      description: paymentDescription || 'Merchant Payment'
    });
  };

  const handleNewPayment = () => {
    setPaymentAmount('');
    setPaymentDescription('');
    setPaymentState('idle');
    setCurrentTransaction(null);
  };

  const formatTime = (date: Date | string) => {
    return new Date(date).toLocaleString();
  };

  const getStatsData = () => {
    const completedTransactions = transactions.filter(t => t.status === 'completed');
    const todayTransactions = completedTransactions.filter(t => {
      const transactionDate = new Date(t.createdAt!);
      const today = new Date();
      return transactionDate.toDateString() === today.toDateString();
    });

    const todaySales = todayTransactions.reduce((sum, t) => sum + parseFloat(t.amount), 0);
    const pendingAmount = transactions
      .filter(t => t.status === 'pending')
      .reduce((sum, t) => sum + parseFloat(t.amount), 0);

    return {
      todaySales,
      transactionCount: todayTransactions.length,
      pendingAmount,
      successRate: completedTransactions.length / Math.max(transactions.length, 1) * 100
    };
  };

  const stats = getStatsData();

  const renderPaymentStatus = () => {
    switch (paymentState) {
      case 'idle':
        return (
          <div className="text-center py-8" data-testid="payment-status-idle">
            <div className="w-20 h-20 bg-muted rounded-full flex items-center justify-center mx-auto mb-4">
              <CreditCard className="w-8 h-8 text-muted-foreground" />
            </div>
            <p className="text-muted-foreground">Enter amount and click Accept Payment to begin</p>
          </div>
        );

      case 'waiting':
        return (
          <div className="text-center py-8" data-testid="payment-status-waiting">
            <motion.div
              className="w-20 h-20 bg-blue-100 dark:bg-blue-900/30 rounded-full flex items-center justify-center mx-auto mb-4 biometric-pulse"
              animate={{ scale: [1, 1.1, 1] }}
              transition={{ duration: 2, repeat: Infinity }}
            >
              <Fingerprint className="w-8 h-8 text-blue-600 fingerprint-animation" />
            </motion.div>
            <h4 className="font-semibold text-lg mb-2">Waiting for Customer</h4>
            <p className="text-muted-foreground mb-4">Customer needs to authenticate with fingerprint</p>
            <div className="bg-blue-50 dark:bg-blue-900/20 p-3 rounded-lg">
              <p className="text-sm font-medium">
                Amount: ₹{currentTransaction?.amount}
              </p>
            </div>
          </div>
        );

      case 'processing':
        return (
          <div className="text-center py-8" data-testid="payment-status-processing">
            <div className="w-20 h-20 bg-yellow-100 dark:bg-yellow-900/30 rounded-full flex items-center justify-center mx-auto mb-4">
              <Loader2 className="w-8 h-8 text-yellow-600 animate-spin" />
            </div>
            <h4 className="font-semibold text-lg mb-2">Processing Payment</h4>
            <p className="text-muted-foreground">Verifying biometric signature...</p>
          </div>
        );

      case 'success':
        return (
          <div className="text-center py-8" data-testid="payment-status-success">
            <motion.div
              className="w-20 h-20 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center mx-auto mb-4"
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ duration: 0.3 }}
            >
              <CheckCircle className="w-8 h-8 text-green-600" />
            </motion.div>
            <h4 className="font-semibold text-lg text-green-600 mb-2">Payment Successful!</h4>
            
            <div className="bg-green-50 dark:bg-green-900/20 p-4 rounded-lg mb-4">
              <div className="flex justify-between text-sm mb-2">
                <span>Amount:</span>
                <span className="font-semibold">₹{currentTransaction?.amount}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span>Transaction ID:</span>
                <span className="font-semibold">{currentTransaction?.id.substr(0, 12)}...</span>
              </div>
            </div>
            
            <Button onClick={handleNewPayment} className="w-full" data-testid="button-new-payment">
              New Payment
            </Button>
          </div>
        );

      case 'error':
        return (
          <div className="text-center py-8" data-testid="payment-status-error">
            <div className="w-20 h-20 bg-red-100 dark:bg-red-900/30 rounded-full flex items-center justify-center mx-auto mb-4">
              <CreditCard className="w-8 h-8 text-red-600" />
            </div>
            <h4 className="font-semibold text-lg text-red-600 mb-2">Payment Failed</h4>
            <p className="text-muted-foreground mb-4">Please try again</p>
            <Button onClick={handleNewPayment} variant="outline" data-testid="button-retry-payment">
              Try Again
            </Button>
          </div>
        );
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-100 dark:from-background dark:via-muted/30 dark:to-card/20">
      {/* Enhanced Navigation Header */}
      <nav className="bg-card/95 backdrop-blur-md shadow-lg border-b border-border/50">
        <div className="max-w-7xl mx-auto px-6 sm:px-8">
          <div className="flex justify-between items-center h-20">
            <div className="flex items-center space-x-4">
              <div className="w-12 h-12 bg-gradient-to-br from-primary to-purple-600 rounded-2xl flex items-center justify-center">
                <Store className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-black text-gradient">BiPay Business</h1>
                <p className="text-sm text-muted-foreground">Merchant Dashboard</p>
              </div>
            </div>
            <div className="flex items-center space-x-6">
              {/* Balance Display */}
              <div className="hidden md:flex items-center space-x-3 glass-morphism rounded-2xl px-4 py-2">
                <div className="w-8 h-8 bg-success/20 rounded-xl flex items-center justify-center">
                  <DollarSign className="w-4 h-4 text-success" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Balance</p>
                  <p className="font-bold text-success">₹{parseFloat(currentMerchant.balance).toLocaleString()}</p>
                </div>
              </div>
              
              {/* Notifications */}
              <Button variant="ghost" size="icon" className="relative" data-testid="button-notifications">
                <Bell className="w-5 h-5" />
                <div className="absolute -top-1 -right-1 w-3 h-3 bg-destructive rounded-full animate-pulse" />
              </Button>
              
              {/* Business Profile */}
              <div className="flex items-center space-x-3 glass-morphism rounded-2xl px-4 py-2">
                <div className="w-10 h-10 bg-gradient-to-br from-primary/20 to-purple-500/10 rounded-xl flex items-center justify-center">
                  <Store className="w-5 h-5 text-primary" />
                </div>
                <div className="hidden sm:block">
                  <p className="font-bold text-foreground">{currentMerchant.businessName}</p>
                  <p className="text-xs text-muted-foreground">{currentMerchant.businessType}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-6 sm:px-8 py-8">
        {/* Enhanced Stats Dashboard */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8"
        >
          <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.1 }}>
            <Card className="merchant-card group cursor-pointer">
              <CardContent className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <div className="w-14 h-14 bg-gradient-to-br from-blue-500 to-blue-600 rounded-2xl flex items-center justify-center group-hover:scale-110 transition-transform">
                    <TrendingUp className="w-7 h-7 text-white" />
                  </div>
                  <div className="text-right">
                    <div className="status-indicator status-completed">
                      <ArrowRight className="w-3 h-3" />
                      +12%
                    </div>
                  </div>
                </div>
                <div>
                  <p className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Today's Sales</p>
                  <p className="text-4xl font-black text-foreground" data-testid="text-todays-sales">
                    ₹{stats.todaySales.toLocaleString()}
                  </p>
                  <p className="text-sm text-success font-medium mt-2">Higher than yesterday</p>
                </div>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.2 }}>
            <Card className="merchant-card group cursor-pointer">
              <CardContent className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <div className="w-14 h-14 bg-gradient-to-br from-green-500 to-emerald-600 rounded-2xl flex items-center justify-center group-hover:scale-110 transition-transform">
                    <Activity className="w-7 h-7 text-white" />
                  </div>
                  <div className="text-right">
                    <div className="status-indicator status-completed">
                      <ArrowRight className="w-3 h-3" />
                      +8%
                    </div>
                  </div>
                </div>
                <div>
                  <p className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Transactions</p>
                  <p className="text-4xl font-black text-foreground" data-testid="text-transaction-count">
                    {stats.transactionCount}
                  </p>
                  <p className="text-sm text-success font-medium mt-2">Active payment flow</p>
                </div>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.3 }}>
            <Card className="merchant-card group cursor-pointer">
              <CardContent className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <div className="w-14 h-14 bg-gradient-to-br from-amber-500 to-orange-600 rounded-2xl flex items-center justify-center group-hover:scale-110 transition-transform">
                    <Clock className="w-7 h-7 text-white" />
                  </div>
                  <div className="text-right">
                    <div className={`status-indicator ${
                      stats.pendingAmount > 0 ? 'status-pending' : 'status-completed'
                    }`}>
                      {stats.pendingAmount > 0 ? <Clock className="w-3 h-3" /> : <CheckCircle className="w-3 h-3" />}
                      {transactions.filter(t => t.status === 'pending').length}
                    </div>
                  </div>
                </div>
                <div>
                  <p className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Pending Amount</p>
                  <p className="text-4xl font-black text-foreground" data-testid="text-pending-amount">
                    ₹{stats.pendingAmount.toLocaleString()}
                  </p>
                  <p className="text-sm text-warning font-medium mt-2">Awaiting completion</p>
                </div>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.4 }}>
            <Card className="merchant-card group cursor-pointer">
              <CardContent className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <div className="w-14 h-14 bg-gradient-to-br from-purple-500 to-violet-600 rounded-2xl flex items-center justify-center group-hover:scale-110 transition-transform">
                    <Shield className="w-7 h-7 text-white" />
                  </div>
                  <div className="text-right">
                    <div className="status-indicator status-completed">
                      <CheckCircle className="w-3 h-3" />
                      Excellent
                    </div>
                  </div>
                </div>
                <div>
                  <p className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Success Rate</p>
                  <p className="text-4xl font-black text-foreground" data-testid="text-success-rate">
                    {stats.successRate.toFixed(1)}%
                  </p>
                  <p className="text-sm text-success font-medium mt-2">Reliable payments</p>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        </motion.div>

        {/* Enhanced Main Actions */}
        <motion.div 
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
          className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-8"
        >
          {/* Enhanced Accept Payment Panel */}
          <div className="lg:col-span-2">
            <Card className="merchant-card">
              <CardHeader className="pb-4">
                <div className="flex items-center space-x-3">
                  <div className="w-10 h-10 bg-gradient-to-br from-primary to-purple-600 rounded-xl flex items-center justify-center">
                    <CreditCard className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <CardTitle className="text-xl font-bold text-foreground">Payment Terminal</CardTitle>
                    <p className="text-sm text-muted-foreground">Secure BiPay transaction processing</p>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-8">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <Label htmlFor="amount" className="text-sm font-semibold text-foreground uppercase tracking-wide">Amount (₹)</Label>
                    <Input
                      id="amount"
                      type="number"
                      placeholder="0.00"
                      className="text-3xl font-black h-16 border-2 rounded-xl focus:border-primary transition-colors"
                      value={paymentAmount}
                      onChange={(e) => setPaymentAmount(e.target.value)}
                      disabled={paymentState !== 'idle'}
                      data-testid="input-payment-amount"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="description" className="text-sm font-semibold text-foreground uppercase tracking-wide">Description</Label>
                    <Input
                      id="description"
                      placeholder="Item description (optional)"
                      className="h-16 border-2 rounded-xl focus:border-primary transition-colors"
                      value={paymentDescription}
                      onChange={(e) => setPaymentDescription(e.target.value)}
                      disabled={paymentState !== 'idle'}
                      data-testid="input-payment-description"
                    />
                  </div>
                </div>

                {/* Enhanced Quick Amount Buttons */}
                <div>
                  <p className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">Quick Amounts</p>
                  <div className="grid grid-cols-4 gap-3">
                    {quickAmounts.map((amount) => (
                      <Button
                        key={amount}
                        variant="outline"
                        size="lg"
                        onClick={() => setPaymentAmount(amount)}
                        disabled={paymentState !== 'idle'}
                        className={`h-14 rounded-xl font-bold transition-all ${
                          paymentAmount === amount 
                            ? 'border-primary bg-primary/10 text-primary' 
                            : 'hover:border-primary/50 hover:bg-primary/5'
                        }`}
                        data-testid={`button-quick-amount-${amount}`}
                      >
                        ₹{amount}
                      </Button>
                    ))}
                  </div>
                </div>

                {/* Enhanced Accept Payment Button */}
                <Button
                  onClick={handleAcceptPayment}
                  className="btn-primary w-full h-16 text-lg font-bold rounded-2xl"
                  disabled={paymentState !== 'idle' || !paymentAmount}
                  data-testid="button-accept-payment"
                >
                  {initiatePaymentMutation.isPending ? (
                    <>
                      <Loader2 className="w-6 h-6 mr-3 animate-spin" />
                      Initiating Payment...
                    </>
                  ) : (
                    <>
                      <Zap className="w-5 h-5 mr-3" />
                      Accept Payment with BiPay
                    </>
                  )}
                </Button>
              </CardContent>
            </Card>
          </div>

          {/* Enhanced Payment Status Panel */}
          <div>
            <Card className="merchant-card">
              <CardHeader className="pb-4">
                <div className="flex items-center space-x-3">
                  <div className="w-10 h-10 bg-gradient-to-br from-green-500 to-emerald-600 rounded-xl flex items-center justify-center">
                    <Activity className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <CardTitle className="text-xl font-bold text-foreground">Transaction Status</CardTitle>
                    <p className="text-sm text-muted-foreground">Real-time payment tracking</p>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {renderPaymentStatus()}
              </CardContent>
            </Card>
          </div>
        </motion.div>

        {/* Enhanced Recent Transactions */}
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.7 }}
        >
          <Card className="merchant-card">
            <CardHeader className="pb-6">
              <div className="flex justify-between items-center">
                <div className="flex items-center space-x-3">
                  <div className="w-10 h-10 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-xl flex items-center justify-center">
                    <BarChart3 className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <CardTitle className="text-xl font-bold text-foreground">Transaction History</CardTitle>
                    <p className="text-sm text-muted-foreground">Latest payment activities</p>
                  </div>
                </div>
                <Button variant="outline" size="sm" className="border-gradient" data-testid="button-view-all-transactions">
                  View All
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {transactions.slice(0, 5).map((transaction, index) => (
                  <motion.div
                    key={transaction.id}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.8 + index * 0.1 }}
                    className="transaction-card p-4"
                    data-testid={`row-transaction-${transaction.id}`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-4">
                        {/* Customer Avatar */}
                        <div className="w-12 h-12 bg-gradient-to-br from-primary/20 to-purple-500/10 rounded-2xl flex items-center justify-center">
                          <UserIcon className="w-6 h-6 text-primary" />
                        </div>
                        
                        {/* Transaction Info */}
                        <div className="space-y-1">
                          <div className="flex items-center space-x-2">
                            <p className="font-bold text-foreground">Customer Payment</p>
                            <div className="w-1 h-1 bg-muted-foreground rounded-full" />
                            <p className="text-sm text-muted-foreground font-mono">
                              ID: *****{Math.random().toString().substr(2, 4)}
                            </p>
                          </div>
                          <div className="flex items-center space-x-2">
                            <Clock className="w-3 h-3 text-muted-foreground" />
                            <p className="text-xs text-muted-foreground">
                              {new Date(transaction.createdAt!).toLocaleString()}
                            </p>
                          </div>
                        </div>
                      </div>
                      
                      {/* Amount and Status */}
                      <div className="text-right space-y-2">
                        <p className="text-2xl font-black text-success">
                          +₹{parseFloat(transaction.amount).toLocaleString()}
                        </p>
                        <div className={`status-indicator ${
                          transaction.status === 'completed' ? 'status-completed' : 
                          transaction.status === 'pending' ? 'status-pending' : 'status-failed'
                        }`} data-testid={`badge-status-${transaction.id}`}>
                          {transaction.status === 'completed' && <CheckCircle className="w-3 h-3" />}
                          {transaction.status === 'pending' && <Clock className="w-3 h-3" />}
                          {transaction.status === 'failed' && <AlertCircle className="w-3 h-3" />}
                          {transaction.status}
                        </div>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>
              
              {transactions.length === 0 && (
                <div className="text-center py-12">
                  <div className="w-16 h-16 bg-muted/50 rounded-2xl flex items-center justify-center mx-auto mb-4">
                    <BarChart3 className="w-8 h-8 text-muted-foreground" />
                  </div>
                  <p className="text-muted-foreground font-medium">No transactions yet</p>
                  <p className="text-sm text-muted-foreground">Start accepting payments to see your transaction history</p>
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </div>
  );
}
