// index.ts
import express from "express";
import http from "http";
import cors from "cors";

import "dotenv/config";
// Route imports
import userRoutes from "./routes/user";
import chatRoutes from "./routes/chat";
import storyRoutes from "./routes/story";
import callRoutes from "./routes/call";
import presenceRoutes from "./routes/presence";
import aiRoutes from "./routes/ai";

// WebSocket (updated version)
import { startWebSocket } from "./utils/socket";   // adjust path if needed

const app = express();

// Middleware
app.use(cors());
app.use(express.static("public"));
app.use(express.json());

// Basic health check
app.get("/", (req, res) => {
  res.send("Welcome to ChatApp API");
});

// API Routes
app.use("/user", userRoutes);           // login, signup, update-profile
app.use("/chat", chatRoutes);           // chat management & messaging
app.use("/story", storyRoutes);         // stories feed
app.use("/call", callRoutes);           // call logs
app.use("/presence", presenceRoutes);   // online/offline status
app.use("/ai", aiRoutes);               // AI chatbot

// Create HTTP server & start WebSocket
const server = http.createServer(app);
startWebSocket(server);

// Start listening on all interfaces (required for physical device access)
const PORT = process.env.PORT || 3000;
server.listen(Number(PORT), '0.0.0.0', () => {
  console.log(`API Started...`);
  console.log(`API URL : http://0.0.0.0:${PORT}`);
});