import { type User, type InsertUser, type Merchant, type InsertMerchant, type Transaction, type InsertTransaction, type PaymentRequest, type InsertPaymentRequest, type Notification, type InsertNotification, type Product, type InsertProduct, type Cart, type InsertCart, type CartItem, type InsertCartItem } from "@shared/schema";
import { randomUUID } from "crypto";

export interface IStorage {
  // User operations
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  updateUser(id: string, updates: Partial<User>): Promise<User>;
  updateUserBalance(id: string, balance: string): Promise<User>;

  // Merchant operations  
  getMerchant(id: string): Promise<Merchant | undefined>;
  getMerchantByEmail(email: string): Promise<Merchant | undefined>;
  createMerchant(merchant: InsertMerchant): Promise<Merchant>;
  updateMerchant(id: string, updates: Partial<Merchant>): Promise<Merchant>;

  // Transaction operations
  getTransaction(id: string): Promise<Transaction | undefined>;
  createTransaction(transaction: InsertTransaction): Promise<Transaction>;
  updateTransaction(id: string, updates: Partial<Transaction>): Promise<Transaction>;
  getUserTransactions(userId: string): Promise<Transaction[]>;
  getMerchantTransactions(merchantId: string): Promise<Transaction[]>;

  // Payment request operations
  getPaymentRequest(id: string): Promise<PaymentRequest | undefined>;
  createPaymentRequest(request: InsertPaymentRequest): Promise<PaymentRequest>;
  updatePaymentRequest(id: string, updates: Partial<PaymentRequest>): Promise<PaymentRequest>;
  getUserPaymentRequests(userId: string): Promise<PaymentRequest[]>;

  // Notification operations
  createNotification(notification: InsertNotification): Promise<Notification>;
  getUserNotifications(userId: string): Promise<Notification[]>;
  getMerchantNotifications(merchantId: string): Promise<Notification[]>;
  markNotificationRead(id: string): Promise<Notification>;
}

export class MemStorage implements IStorage {
  private users: Map<string, User>;
  private merchants: Map<string, Merchant>;
  private transactions: Map<string, Transaction>;
  private paymentRequests: Map<string, PaymentRequest>;
  private notifications: Map<string, Notification>;

  constructor() {
    this.users = new Map();
    this.merchants = new Map();
    this.transactions = new Map();
    this.paymentRequests = new Map();
    this.notifications = new Map();

    // Initialize with some sample data
    this.initializeSampleData();
  }

  private initializeSampleData() {
    // Create sample user
    const user: User = {
      id: "user-1",
      username: "johndoe",
      email: "john@example.com",
      password: "hashedpassword",
      balance: "12450.00",
      fingerprintId: "fp-john-123",
      faceId: "face-john-456",
      biometricEnabled: true,
      twoFactorEnabled: false,
      createdAt: new Date(),
    };
    this.users.set(user.id, user);

    // Create sample merchant
    const merchant: Merchant = {
      id: "merchant-1",
      name: "Tech Store",
      email: "store@techstore.com",
      password: "hashedpassword",
      businessName: "Tech Store Inc.",
      businessType: "Electronics",
      balance: "45250.00",
      createdAt: new Date(),
    };
    this.merchants.set(merchant.id, merchant);

    // Create sample transactions
    const transactions = [
      {
        id: "tx-1",
        fromUserId: null,
        toUserId: "user-1",
        merchantId: null,
        amount: "2500.00",
        status: "completed",
        type: "p2p",
        description: "Payment from Sarah Wilson",
        biometricAuth: { method: "fingerprint" },
        riskScore: "0.2",
        requiresFaceAuth: false,
        createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000), // 2 hours ago
        completedAt: new Date(Date.now() - 2 * 60 * 60 * 1000),
      },
      {
        id: "tx-2",
        fromUserId: "user-1",
        toUserId: null,
        merchantId: "merchant-1",
        amount: "350.00",
        status: "completed",
        type: "merchant_payment",
        description: "Coffee Shop",
        biometricAuth: { method: "fingerprint" },
        riskScore: "0.1",
        requiresFaceAuth: false,
        createdAt: new Date(Date.now() - 24 * 60 * 60 * 1000), // Yesterday
        completedAt: new Date(Date.now() - 24 * 60 * 60 * 1000),
      },
    ];

    transactions.forEach(tx => {
      this.transactions.set(tx.id, tx as Transaction);
    });
  }

  async getUser(id: string): Promise<User | undefined> {
    return this.users.get(id);
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(user => user.username === username);
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(user => user.email === email);
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const id = randomUUID();
    const user: User = {
      ...insertUser,
      id,
      balance: insertUser.balance || "0.00",
      fingerprintId: insertUser.fingerprintId || null,
      faceId: insertUser.faceId || null,
      biometricEnabled: insertUser.biometricEnabled ?? false,
      twoFactorEnabled: insertUser.twoFactorEnabled ?? false,
      createdAt: new Date(),
    };
    this.users.set(id, user);
    return user;
  }

  async updateUser(id: string, updates: Partial<User>): Promise<User> {
    const user = this.users.get(id);
    if (!user) throw new Error("User not found");
    
    const updatedUser = { ...user, ...updates };
    this.users.set(id, updatedUser);
    return updatedUser;
  }

  async updateUserBalance(id: string, balance: string): Promise<User> {
    return this.updateUser(id, { balance });
  }

  async getMerchant(id: string): Promise<Merchant | undefined> {
    return this.merchants.get(id);
  }

  async getMerchantByEmail(email: string): Promise<Merchant | undefined> {
    return Array.from(this.merchants.values()).find(merchant => merchant.email === email);
  }

  async createMerchant(insertMerchant: InsertMerchant): Promise<Merchant> {
    const id = randomUUID();
    const merchant: Merchant = {
      ...insertMerchant,
      id,
      balance: insertMerchant.balance || "0.00",
      businessType: insertMerchant.businessType || null,
      createdAt: new Date(),
    };
    this.merchants.set(id, merchant);
    return merchant;
  }

  async updateMerchant(id: string, updates: Partial<Merchant>): Promise<Merchant> {
    const merchant = this.merchants.get(id);
    if (!merchant) throw new Error("Merchant not found");
    
    const updatedMerchant = { ...merchant, ...updates };
    this.merchants.set(id, updatedMerchant);
    return updatedMerchant;
  }

  async getTransaction(id: string): Promise<Transaction | undefined> {
    return this.transactions.get(id);
  }

  async createTransaction(insertTransaction: InsertTransaction): Promise<Transaction> {
    const id = randomUUID();
    const transaction: Transaction = {
      ...insertTransaction,
      id,
      status: insertTransaction.status || "pending",
      fromUserId: insertTransaction.fromUserId || null,
      toUserId: insertTransaction.toUserId || null,
      merchantId: insertTransaction.merchantId || null,
      description: insertTransaction.description || null,
      biometricAuth: insertTransaction.biometricAuth ?? null,
      riskScore: insertTransaction.riskScore || null,
      requiresFaceAuth: insertTransaction.requiresFaceAuth ?? false,
      createdAt: new Date(),
      completedAt: null,
    };
    this.transactions.set(id, transaction);
    return transaction;
  }

  async updateTransaction(id: string, updates: Partial<Transaction>): Promise<Transaction> {
    const transaction = this.transactions.get(id);
    if (!transaction) throw new Error("Transaction not found");
    
    const updatedTransaction = { ...transaction, ...updates };
    if (updates.status === "completed" && !updatedTransaction.completedAt) {
      updatedTransaction.completedAt = new Date();
    }
    this.transactions.set(id, updatedTransaction);
    return updatedTransaction;
  }

  async getUserTransactions(userId: string): Promise<Transaction[]> {
    return Array.from(this.transactions.values())
      .filter(tx => tx.fromUserId === userId || tx.toUserId === userId)
      .sort((a, b) => new Date(b.createdAt!).getTime() - new Date(a.createdAt!).getTime());
  }

  async getMerchantTransactions(merchantId: string): Promise<Transaction[]> {
    return Array.from(this.transactions.values())
      .filter(tx => tx.merchantId === merchantId)
      .sort((a, b) => new Date(b.createdAt!).getTime() - new Date(a.createdAt!).getTime());
  }

  async getPaymentRequest(id: string): Promise<PaymentRequest | undefined> {
    return this.paymentRequests.get(id);
  }

  async createPaymentRequest(insertRequest: InsertPaymentRequest): Promise<PaymentRequest> {
    const id = randomUUID();
    const request: PaymentRequest = {
      ...insertRequest,
      id,
      description: insertRequest.description || null,
      status: insertRequest.status || "pending",
      createdAt: new Date(),
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000), // Expire after 24 hours
    };
    this.paymentRequests.set(id, request);
    return request;
  }

  async updatePaymentRequest(id: string, updates: Partial<PaymentRequest>): Promise<PaymentRequest> {
    const request = this.paymentRequests.get(id);
    if (!request) throw new Error("Payment request not found");
    
    const updatedRequest = { ...request, ...updates };
    this.paymentRequests.set(id, updatedRequest);
    return updatedRequest;
  }

  async getUserPaymentRequests(userId: string): Promise<PaymentRequest[]> {
    return Array.from(this.paymentRequests.values())
      .filter(req => req.fromUserId === userId || req.toUserId === userId)
      .sort((a, b) => new Date(b.createdAt!).getTime() - new Date(a.createdAt!).getTime());
  }

  async createNotification(insertNotification: InsertNotification): Promise<Notification> {
    const id = randomUUID();
    const notification: Notification = {
      ...insertNotification,
      id,
      userId: insertNotification.userId || null,
      merchantId: insertNotification.merchantId || null,
      data: insertNotification.data || null,
      isRead: insertNotification.isRead ?? false,
      createdAt: new Date(),
    };
    this.notifications.set(id, notification);
    return notification;
  }

  async getUserNotifications(userId: string): Promise<Notification[]> {
    return Array.from(this.notifications.values())
      .filter(notif => notif.userId === userId)
      .sort((a, b) => new Date(b.createdAt!).getTime() - new Date(a.createdAt!).getTime());
  }

  async getMerchantNotifications(merchantId: string): Promise<Notification[]> {
    return Array.from(this.notifications.values())
      .filter(notif => notif.merchantId === merchantId)
      .sort((a, b) => new Date(b.createdAt!).getTime() - new Date(a.createdAt!).getTime());
  }

  async markNotificationRead(id: string): Promise<Notification> {
    return this.updateNotification(id, { isRead: true });
  }

  private async updateNotification(id: string, updates: Partial<Notification>): Promise<Notification> {
    const notification = this.notifications.get(id);
    if (!notification) throw new Error("Notification not found");
    
    const updatedNotification = { ...notification, ...updates };
    this.notifications.set(id, updatedNotification);
    return updatedNotification;
  }
}

export const storage = new MemStorage();
