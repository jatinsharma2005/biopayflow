import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { CreditCard, Shield, Zap } from "lucide-react";

interface LoadingScreenProps {
  onLoadingComplete: () => void;
}

const LoadingScreen = ({ onLoadingComplete }: LoadingScreenProps) => {
  const [progress, setProgress] = useState(0);
  const [currentText, setCurrentText] = useState("");
  const [showSecondaryElements, setShowSecondaryElements] = useState(false);
  
  const tagline = "Securing your payments...";
  const features = [
    { icon: Shield, text: "Bank-grade security" },
    { icon: Zap, text: "Lightning fast transfers" },
    { icon: CreditCard, text: "Multi-payment support" }
  ];

  // Typewriter effect
  useEffect(() => {
    let timeout: NodeJS.Timeout;
    if (currentText.length < tagline.length) {
      timeout = setTimeout(() => {
        setCurrentText(tagline.slice(0, currentText.length + 1));
      }, 100);
    }
    return () => clearTimeout(timeout);
  }, [currentText]);

  // Progress animation
  useEffect(() => {
    const interval = setInterval(() => {
      setProgress(prev => {
        if (prev >= 100) {
          clearInterval(interval);
          setTimeout(onLoadingComplete, 500);
          return 100;
        }
        return prev + 1;
      });
    }, 25);

    return () => clearInterval(interval);
  }, [onLoadingComplete]);

  // Show secondary elements after a delay
  useEffect(() => {
    const timer = setTimeout(() => {
      setShowSecondaryElements(true);
    }, 1000);
    return () => clearTimeout(timer);
  }, []);

  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-center justify-center"
      style={{
        background: "linear-gradient(135deg, #667eea 0%, #764ba2 50%, #f093fb 100%)"
      }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.5 }}
      data-testid="loading-screen"
    >
      {/* Animated background elements */}
      <div className="absolute inset-0 overflow-hidden">
        {[...Array(20)].map((_, i) => (
          <motion.div
            key={i}
            className="absolute w-2 h-2 bg-white/20 rounded-full"
            style={{
              left: `${Math.random() * 100}%`,
              top: `${Math.random() * 100}%`,
            }}
            animate={{
              y: [0, -100, 0],
              opacity: [0.2, 0.8, 0.2],
            }}
            transition={{
              duration: 3 + Math.random() * 2,
              repeat: Infinity,
              delay: Math.random() * 2,
            }}
          />
        ))}
      </div>

      <div className="relative z-10 text-center px-8 max-w-md">
        {/* BiPay Logo with pulse animation */}
        <motion.div
          className="relative mb-12"
          initial={{ scale: 0.5, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.8, ease: "easeOut" }}
          data-testid="logo-container"
        >
          <motion.div
            className="w-32 h-32 mx-auto bg-white/20 backdrop-blur-md rounded-full flex items-center justify-center border-4 border-white/30"
            animate={{
              boxShadow: [
                "0 0 0 0 rgba(255, 255, 255, 0.4)",
                "0 0 0 20px rgba(255, 255, 255, 0)",
                "0 0 0 0 rgba(255, 255, 255, 0.4)"
              ]
            }}
            transition={{
              duration: 2,
              repeat: Infinity,
              ease: "easeInOut"
            }}
          >
            <div className="text-6xl font-bold text-white">
              <span className="text-blue-200">Bi</span>
              <span className="text-purple-200">Pay</span>
            </div>
          </motion.div>
        </motion.div>

        {/* Loading Spinner */}
        <motion.div
          className="relative mb-8"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.5, duration: 0.5 }}
        >
          <motion.div
            className="w-16 h-16 mx-auto border-4 border-white/30 border-t-white rounded-full"
            animate={{ rotate: 360 }}
            transition={{
              duration: 1,
              repeat: Infinity,
              ease: "linear"
            }}
            data-testid="loading-spinner"
          />
        </motion.div>

        {/* Progress Bar */}
        <motion.div
          className="mb-8"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.8, duration: 0.5 }}
        >
          <div className="w-full bg-white/20 rounded-full h-2 mb-4 backdrop-blur-sm">
            <motion.div
              className="bg-gradient-to-r from-blue-400 to-purple-400 h-2 rounded-full"
              style={{ width: `${progress}%` }}
              initial={{ width: "0%" }}
              data-testid="progress-bar"
            />
          </div>
          <motion.div
            className="text-white/90 text-lg font-semibold"
            data-testid="progress-text"
          >
            {progress}%
          </motion.div>
        </motion.div>

        {/* Typewriter Text */}
        <motion.div
          className="mb-8"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1.2, duration: 0.5 }}
        >
          <div className="text-white text-xl font-medium h-8 flex items-center justify-center">
            <span data-testid="typewriter-text">{currentText}</span>
            <motion.span
              className="inline-block w-0.5 h-6 bg-white ml-1"
              animate={{ opacity: [0, 1, 0] }}
              transition={{ duration: 1, repeat: Infinity }}
            >
              |
            </motion.span>
          </div>
        </motion.div>

        {/* Feature highlights with staggered animation */}
        <AnimatePresence>
          {showSecondaryElements && (
            <motion.div
              className="space-y-4"
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 1.5, duration: 0.8 }}
            >
              {features.map((feature, index) => (
                <motion.div
                  key={feature.text}
                  className="flex items-center justify-center space-x-3 text-white/80"
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 1.7 + index * 0.2, duration: 0.5 }}
                  data-testid={`feature-${index}`}
                >
                  <feature.icon className="w-5 h-5" />
                  <span className="text-sm font-medium">{feature.text}</span>
                </motion.div>
              ))}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Bottom accent */}
        <motion.div
          className="absolute bottom-8 left-1/2 transform -translate-x-1/2"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 2, duration: 0.5 }}
        >
          <div className="flex space-x-1">
            {[...Array(3)].map((_, i) => (
              <motion.div
                key={i}
                className="w-2 h-2 bg-white/60 rounded-full"
                animate={{
                  scale: [1, 1.2, 1],
                  opacity: [0.6, 1, 0.6],
                }}
                transition={{
                  duration: 1.5,
                  repeat: Infinity,
                  delay: i * 0.2,
                }}
              />
            ))}
          </div>
        </motion.div>
      </div>

      {/* Gradient overlay for depth */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/20 via-transparent to-transparent pointer-events-none" />
    </motion.div>
  );
};

export default LoadingScreen;