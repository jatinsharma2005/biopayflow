import type { Express } from "express";
import { createServer, type Server } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { storage } from "./storage";
import { insertUserSchema, insertMerchantSchema, insertTransactionSchema, insertPaymentRequestSchema } from "@shared/schema";
import { randomUUID } from "crypto";

interface WebSocketClient extends WebSocket {
  userId?: string;
  merchantId?: string;
  type?: "user" | "merchant";
}

export async function registerRoutes(app: Express): Promise<Server> {
  const httpServer = createServer(app);

  // WebSocket server for real-time notifications
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });
  const clients = new Map<string, WebSocketClient>();

  wss.on('connection', (ws: WebSocketClient, req) => {
    console.log('New WebSocket connection');

    ws.on('message', (data) => {
      try {
        const message = JSON.parse(data.toString());
        if (message.type === 'auth') {
          ws.userId = message.userId;
          ws.merchantId = message.merchantId;
          ws.type = message.userType;
          const clientId = message.userId || message.merchantId;
          clients.set(clientId, ws);
        }
      } catch (error) {
        console.error('WebSocket message error:', error);
      }
    });

    ws.on('close', () => {
      // Remove client from map
      for (const [clientId, client] of clients.entries()) {
        if (client === ws) {
          clients.delete(clientId);
          break;
        }
      }
    });
  });

  // Helper function to broadcast to specific client
  const broadcastToClient = (clientId: string, message: any) => {
    const client = clients.get(clientId);
    if (client && client.readyState === WebSocket.OPEN) {
      client.send(JSON.stringify(message));
    }
  };

  // AI Risk Assessment - determines if face verification is needed
  const assessTransactionRisk = (amount: number, fromUserId?: string): { score: number; requiresFace: boolean } => {
    let score = 0;

    // High amount transactions are riskier
    if (amount > 5000) score += 0.4;
    else if (amount > 1000) score += 0.2;

    // Add random factor to simulate other risk indicators
    score += Math.random() * 0.3;

    const requiresFace = score > 0.6; // Require face auth if risk score > 0.6
    
    return { score, requiresFace };
  };

  // Authentication routes
  app.post("/api/auth/register", async (req, res) => {
    try {
      const userData = insertUserSchema.parse(req.body);
      const existingUser = await storage.getUserByEmail(userData.email);
      
      if (existingUser) {
        return res.status(400).json({ message: "User already exists" });
      }

      const user = await storage.createUser(userData);
      res.json({ user: { ...user, password: undefined } });
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.post("/api/auth/login", async (req, res) => {
    try {
      const { email, password } = req.body;
      const user = await storage.getUserByEmail(email);
      
      if (!user || user.password !== password) {
        return res.status(401).json({ message: "Invalid credentials" });
      }

      res.json({ user: { ...user, password: undefined } });
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  // Merchant authentication
  app.post("/api/merchant/auth/register", async (req, res) => {
    try {
      const merchantData = insertMerchantSchema.parse(req.body);
      const existingMerchant = await storage.getMerchantByEmail(merchantData.email);
      
      if (existingMerchant) {
        return res.status(400).json({ message: "Merchant already exists" });
      }

      const merchant = await storage.createMerchant(merchantData);
      res.json({ merchant: { ...merchant, password: undefined } });
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.post("/api/merchant/auth/login", async (req, res) => {
    try {
      const { email, password } = req.body;
      const merchant = await storage.getMerchantByEmail(email);
      
      if (!merchant || merchant.password !== password) {
        return res.status(401).json({ message: "Invalid credentials" });
      }

      res.json({ merchant: { ...merchant, password: undefined } });
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  // User profile routes
  app.get("/api/user/:id", async (req, res) => {
    try {
      const user = await storage.getUser(req.params.id);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }
      res.json({ ...user, password: undefined });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.put("/api/user/:id", async (req, res) => {
    try {
      const user = await storage.updateUser(req.params.id, req.body);
      res.json({ ...user, password: undefined });
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  // Transaction routes
  app.post("/api/transaction/send", async (req, res) => {
    try {
      const { fromUserId, toUserId, amount, description, biometricMethod } = req.body;
      
      const sender = await storage.getUser(fromUserId);
      const receiver = await storage.getUser(toUserId);

      if (!sender || !receiver) {
        return res.status(404).json({ message: "User not found" });
      }

      const amountNum = parseFloat(amount);
      if (parseFloat(sender.balance) < amountNum) {
        return res.status(400).json({ message: "Insufficient balance" });
      }

      // Assess transaction risk
      const riskAssessment = assessTransactionRisk(amountNum, fromUserId);

      const transaction = await storage.createTransaction({
        fromUserId,
        toUserId,
        merchantId: null,
        amount: amount.toString(),
        status: "pending",
        type: "p2p",
        description,
        biometricAuth: { method: biometricMethod },
        riskScore: riskAssessment.score.toString(),
        requiresFaceAuth: riskAssessment.requiresFace,
      });

      res.json({ 
        transaction,
        requiresFaceAuth: riskAssessment.requiresFace 
      });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/transaction/complete", async (req, res) => {
    try {
      const { transactionId, faceAuthComplete } = req.body;
      
      const transaction = await storage.getTransaction(transactionId);
      if (!transaction) {
        return res.status(404).json({ message: "Transaction not found" });
      }

      if (transaction.requiresFaceAuth && !faceAuthComplete) {
        return res.status(400).json({ message: "Face authentication required" });
      }

      // Process the transaction
      const sender = await storage.getUser(transaction.fromUserId!);
      const receiver = await storage.getUser(transaction.toUserId!);

      if (!sender || !receiver) {
        return res.status(404).json({ message: "User not found" });
      }

      const amount = parseFloat(transaction.amount);
      const newSenderBalance = (parseFloat(sender.balance) - amount).toString();
      const newReceiverBalance = (parseFloat(receiver.balance) + amount).toString();

      // Update balances
      await storage.updateUserBalance(sender.id, newSenderBalance);
      await storage.updateUserBalance(receiver.id, newReceiverBalance);

      // Complete transaction
      const completedTransaction = await storage.updateTransaction(transactionId, {
        status: "completed",
        completedAt: new Date(),
      });

      // Create notifications
      await storage.createNotification({
        userId: sender.id,
        merchantId: null,
        type: "payment_sent",
        title: "Payment Sent",
        message: `You sent ₹${amount} to ${receiver.username}`,
        isRead: false,
        data: { transactionId },
      });

      await storage.createNotification({
        userId: receiver.id,
        merchantId: null,
        type: "payment_received",
        title: "Payment Received",
        message: `You received ₹${amount} from ${sender.username}`,
        isRead: false,
        data: { transactionId },
      });

      // Send real-time notifications
      broadcastToClient(sender.id, {
        type: "transaction_completed",
        transaction: completedTransaction,
        newBalance: newSenderBalance,
      });

      broadcastToClient(receiver.id, {
        type: "payment_received",
        transaction: completedTransaction,
        newBalance: newReceiverBalance,
      });

      res.json(completedTransaction);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Merchant payment routes
  app.post("/api/merchant/payment/initiate", async (req, res) => {
    try {
      const { merchantId, amount, description } = req.body;
      
      const merchant = await storage.getMerchant(merchantId);
      if (!merchant) {
        return res.status(404).json({ message: "Merchant not found" });
      }

      const amountNum = parseFloat(amount);
      const riskAssessment = assessTransactionRisk(amountNum);

      const transaction = await storage.createTransaction({
        fromUserId: null,
        toUserId: null,
        merchantId,
        amount: amount.toString(),
        status: "pending",
        type: "merchant_payment",
        description,
        biometricAuth: null,
        riskScore: riskAssessment.score.toString(),
        requiresFaceAuth: riskAssessment.requiresFace,
      });

      res.json({ 
        transaction,
        requiresFaceAuth: riskAssessment.requiresFace 
      });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/merchant/payment/complete", async (req, res) => {
    try {
      const { transactionId, userId, biometricMethod, faceAuthComplete } = req.body;
      
      const transaction = await storage.getTransaction(transactionId);
      if (!transaction) {
        return res.status(404).json({ message: "Transaction not found" });
      }

      if (transaction.requiresFaceAuth && !faceAuthComplete) {
        return res.status(400).json({ message: "Face authentication required" });
      }

      const user = await storage.getUser(userId);
      const merchant = await storage.getMerchant(transaction.merchantId!);

      if (!user || !merchant) {
        return res.status(404).json({ message: "User or merchant not found" });
      }

      const amount = parseFloat(transaction.amount);
      if (parseFloat(user.balance) < amount) {
        return res.status(400).json({ message: "Insufficient balance" });
      }

      // Update balances
      const newUserBalance = (parseFloat(user.balance) - amount).toString();
      const newMerchantBalance = (parseFloat(merchant.balance) + amount).toString();

      await storage.updateUserBalance(user.id, newUserBalance);
      await storage.updateMerchant(merchant.id, { balance: newMerchantBalance });

      // Complete transaction
      const completedTransaction = await storage.updateTransaction(transactionId, {
        fromUserId: userId,
        status: "completed",
        biometricAuth: { method: biometricMethod, faceAuth: faceAuthComplete },
        completedAt: new Date(),
      });

      // Send real-time notifications
      broadcastToClient(userId, {
        type: "merchant_payment_completed",
        transaction: completedTransaction,
        newBalance: newUserBalance,
      });

      broadcastToClient(merchant.id, {
        type: "payment_received",
        transaction: completedTransaction,
        customer: { username: user.username },
      });

      res.json(completedTransaction);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Transaction history routes
  app.get("/api/user/:userId/transactions", async (req, res) => {
    try {
      const transactions = await storage.getUserTransactions(req.params.userId);
      res.json(transactions);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/merchant/:merchantId/transactions", async (req, res) => {
    try {
      const transactions = await storage.getMerchantTransactions(req.params.merchantId);
      res.json(transactions);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Payment request routes
  app.post("/api/payment-request", async (req, res) => {
    try {
      const requestData = insertPaymentRequestSchema.parse(req.body);
      const request = await storage.createPaymentRequest(requestData);
      
      // Notify the target user
      const fromUser = await storage.getUser(request.fromUserId);
      if (fromUser) {
        await storage.createNotification({
          userId: request.toUserId,
          merchantId: null,
          type: "request_received",
          title: "Payment Request",
          message: `${fromUser.username} requested ₹${request.amount}`,
          isRead: false,
          data: { requestId: request.id },
        });

        broadcastToClient(request.toUserId, {
          type: "payment_request_received",
          request,
          fromUser: { username: fromUser.username },
        });
      }

      res.json(request);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/user/:userId/payment-requests", async (req, res) => {
    try {
      const requests = await storage.getUserPaymentRequests(req.params.userId);
      res.json(requests);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Notification routes
  app.get("/api/user/:userId/notifications", async (req, res) => {
    try {
      const notifications = await storage.getUserNotifications(req.params.userId);
      res.json(notifications);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.put("/api/notification/:id/read", async (req, res) => {
    try {
      const notification = await storage.markNotificationRead(req.params.id);
      res.json(notification);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  return httpServer;
}
