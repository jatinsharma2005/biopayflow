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
  CreditCard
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
    <div className="min-h-screen bg-muted/30">
      {/* Navigation Header */}
      <nav className="bg-card shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-6 sm:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center">
              <Store className="w-8 h-8 text-primary mr-3" />
              <h1 className="text-2xl font-bold">BiPay Merchant</h1>
            </div>
            <div className="flex items-center space-x-4">
              <Button variant="ghost" size="icon" data-testid="button-notifications">
                <Bell className="w-5 h-5" />
              </Button>
              <div className="flex items-center space-x-2">
                <div className="w-8 h-8 bg-primary/10 rounded-full flex items-center justify-center">
                  <Store className="w-4 h-4 text-primary" />
                </div>
                <span className="text-sm font-medium">{currentMerchant.businessName}</span>
              </div>
            </div>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-6 sm:px-8 py-8">
        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <Card className="hover:shadow-md transition-shadow">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Today's Sales</p>
                  <p className="text-3xl font-bold" data-testid="text-todays-sales">
                    ₹{stats.todaySales.toLocaleString()}
                  </p>
                </div>
                <div className="w-12 h-12 bg-blue-100 dark:bg-blue-900/30 rounded-xl flex items-center justify-center">
                  <TrendingUp className="w-6 h-6 text-blue-600" />
                </div>
              </div>
              <p className="text-sm text-green-600 mt-2">+12% from yesterday</p>
            </CardContent>
          </Card>

          <Card className="hover:shadow-md transition-shadow">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Transactions</p>
                  <p className="text-3xl font-bold" data-testid="text-transaction-count">
                    {stats.transactionCount}
                  </p>
                </div>
                <div className="w-12 h-12 bg-green-100 dark:bg-green-900/30 rounded-xl flex items-center justify-center">
                  <RefreshCw className="w-6 h-6 text-green-600" />
                </div>
              </div>
              <p className="text-sm text-green-600 mt-2">+8% from yesterday</p>
            </CardContent>
          </Card>

          <Card className="hover:shadow-md transition-shadow">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Pending</p>
                  <p className="text-3xl font-bold" data-testid="text-pending-amount">
                    ₹{stats.pendingAmount.toLocaleString()}
                  </p>
                </div>
                <div className="w-12 h-12 bg-yellow-100 dark:bg-yellow-900/30 rounded-xl flex items-center justify-center">
                  <Clock className="w-6 h-6 text-yellow-600" />
                </div>
              </div>
              <p className="text-sm text-muted-foreground mt-2">
                {transactions.filter(t => t.status === 'pending').length} pending payments
              </p>
            </CardContent>
          </Card>

          <Card className="hover:shadow-md transition-shadow">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Success Rate</p>
                  <p className="text-3xl font-bold" data-testid="text-success-rate">
                    {stats.successRate.toFixed(1)}%
                  </p>
                </div>
                <div className="w-12 h-12 bg-purple-100 dark:bg-purple-900/30 rounded-xl flex items-center justify-center">
                  <CheckCircle className="w-6 h-6 text-purple-600" />
                </div>
              </div>
              <p className="text-sm text-green-600 mt-2">Excellent performance</p>
            </CardContent>
          </Card>
        </div>

        {/* Main Actions */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-8">
          {/* Accept Payment Panel */}
          <div className="lg:col-span-2">
            <Card>
              <CardHeader>
                <CardTitle>Accept Payment</CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="amount">Amount (₹)</Label>
                    <Input
                      id="amount"
                      type="number"
                      placeholder="0.00"
                      className="text-2xl font-semibold"
                      value={paymentAmount}
                      onChange={(e) => setPaymentAmount(e.target.value)}
                      disabled={paymentState !== 'idle'}
                      data-testid="input-payment-amount"
                    />
                  </div>
                  <div>
                    <Label htmlFor="description">Description</Label>
                    <Input
                      id="description"
                      placeholder="Item description (optional)"
                      value={paymentDescription}
                      onChange={(e) => setPaymentDescription(e.target.value)}
                      disabled={paymentState !== 'idle'}
                      data-testid="input-payment-description"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-3">
                  {quickAmounts.map((amount) => (
                    <Button
                      key={amount}
                      variant="outline"
                      size="sm"
                      onClick={() => setPaymentAmount(amount)}
                      disabled={paymentState !== 'idle'}
                      data-testid={`button-quick-amount-${amount}`}
                    >
                      ₹{amount}
                    </Button>
                  ))}
                </div>

                <Button
                  onClick={handleAcceptPayment}
                  className="w-full"
                  size="lg"
                  disabled={paymentState !== 'idle' || !paymentAmount}
                  data-testid="button-accept-payment"
                >
                  {initiatePaymentMutation.isPending ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Processing...
                    </>
                  ) : (
                    'Accept Payment with BiPay'
                  )}
                </Button>
              </CardContent>
            </Card>
          </div>

          {/* Payment Status Panel */}
          <div>
            <Card>
              <CardHeader>
                <CardTitle>Payment Status</CardTitle>
              </CardHeader>
              <CardContent>
                {renderPaymentStatus()}
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Recent Transactions */}
        <Card>
          <CardHeader>
            <div className="flex justify-between items-center">
              <CardTitle>Recent Transactions</CardTitle>
              <Button variant="ghost" size="sm" data-testid="button-view-all-transactions">
                View All
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b">
                    <th className="text-left py-3 px-4 font-semibold text-muted-foreground">Time</th>
                    <th className="text-left py-3 px-4 font-semibold text-muted-foreground">Customer</th>
                    <th className="text-left py-3 px-4 font-semibold text-muted-foreground">Amount</th>
                    <th className="text-left py-3 px-4 font-semibold text-muted-foreground">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {transactions.slice(0, 5).map((transaction) => (
                    <tr key={transaction.id} data-testid={`row-transaction-${transaction.id}`}>
                      <td className="py-4 px-4">
                        <div>
                          <p className="font-medium">
                            {new Date(transaction.createdAt!).toLocaleTimeString()}
                          </p>
                          <p className="text-sm text-muted-foreground">
                            {new Date(transaction.createdAt!).toLocaleDateString()}
                          </p>
                        </div>
                      </td>
                      <td className="py-4 px-4">
                        <div className="flex items-center space-x-3">
                          <div className="w-8 h-8 bg-primary/10 rounded-full flex items-center justify-center">
                            <UserIcon className="w-4 h-4 text-primary" />
                          </div>
                          <div>
                            <p className="font-medium">Customer</p>
                            <p className="text-sm text-muted-foreground">
                              BiPay ID: *****{Math.random().toString().substr(2, 4)}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-4 px-4 font-semibold text-green-600">
                        ₹{parseFloat(transaction.amount).toLocaleString()}
                      </td>
                      <td className="py-4 px-4">
                        <Badge 
                          variant={transaction.status === 'completed' ? 'default' : 'secondary'}
                          data-testid={`badge-status-${transaction.id}`}
                        >
                          {transaction.status}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
