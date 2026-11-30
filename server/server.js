import express from 'express';
import dotenv from 'dotenv';
// 1. Initialize dotenv immediately after importing it
dotenv.config(); 

import path from 'path';
import { fileURLToPath } from 'url';
import cors from 'cors';
import http from 'http';
import { Server } from 'socket.io';
import connectDB from './config/db.js';
import session from 'express-session';
import passport from 'passport';
import './config/passport.js';
import { notFound, errorHandler } from './middleware/errorMiddleware.js';

// Import Routes
import authRoutes from './routes/authRoutes.js';
import productRoutes from './routes/productRoutes.js';
import cartRoutes from './routes/cartRoutes.js';
import orderRoutes from './routes/orderRoutes.js';
import userRoutes from './routes/userRoutes.js';
import sellerRoutes from './routes/sellerRoutes.js';
import wishlistRoutes from './routes/wishlistRoutes.js';
import commentRoutes from './routes/commentRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import uploadRoutes from './routes/uploadRoutes.js';
import chatbotRoutes from './routes/chatbotRoutes.js';
import locationRoutes from './routes/locationRoutes.js';

// 2. DEBUG: Verify env variables are actually loaded
console.log('--- ENV VERIFICATION ---');
console.log('NODE_ENV:', process.env.NODE_ENV);
console.log('JWT_SECRET Loaded:', process.env.JWT_SECRET ? 'YES' : 'NO');
console.log('------------------------');

// Connect to Database
connectDB();

const app = express();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "http://localhost:3000",
    methods: ["GET", "POST"]
  }
});

// Socket logic remains the same...
io.on('connection', (socket) => {
    console.log('A user connected:', socket.id);
    socket.on('joinWishlist', (wishlistId) => {
        socket.join(wishlistId);
    });
    socket.on('sendMessage', (data) => {
        io.to(data.wishlistId).emit('receiveMessage', data.message);
    });
    socket.on('disconnect', () => {
        console.log('User disconnected:', socket.id);
    });
});

// Middleware
app.use(express.json());
app.use(cors());

// Ensure SESSION_SECRET is loaded
app.use(
  session({
    secret: process.env.SESSION_SECRET || 'a_backup_secret_for_dev_only',
    resave: false,
    saveUninitialized: false,
  })
);

app.use(passport.initialize());
app.use(passport.session());

app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(path.join(__dirname, 'public', 'uploads')));

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/cart', cartRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/users', userRoutes);
app.use('/api/wishlist', wishlistRoutes);
app.use('/api/comments', commentRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/upload', uploadRoutes);
app.use('/api/chatbot', chatbotRoutes);
app.use('/api/location', locationRoutes);
app.use('/api/seller', sellerRoutes);

app.get('/', (req, res) => {
    res.send('API is running...');
});

app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

server.listen(PORT, () => {
  // Use a fallback for the mode log just in case
  const mode = process.env.NODE_ENV || 'development';
  console.log(`Server running in ${mode} mode on port ${PORT}`);
});