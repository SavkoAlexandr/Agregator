import express from "express";
import http from "http";
import mongoose from "mongoose";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import jwt from "jsonwebtoken";
import { Server } from "socket.io";
import { config } from "./config.js";
import authRoutes from "./routes/authRoutes.js";
import adRoutes from "./routes/adRoutes.js";

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: config.clientUrls, credentials: true }
});

app.use(helmet());
app.use(cors({ origin: config.clientUrls, credentials: true }));
app.use(morgan("dev"));
app.use(express.json({ limit: "256kb" }));

app.use((req, _res, next) => {
  req.io = io;
  next();
});

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.use("/api/auth", authRoutes);
app.use("/api/ads", adRoutes);

io.use((socket, next) => {
  const token = socket.handshake.auth?.token;
  if (!token) return next(new Error("Unauthorized"));
  try {
    const payload = jwt.verify(token, config.jwtSecret);
    socket.user = payload;
    return next();
  } catch {
    return next(new Error("Unauthorized"));
  }
});

io.on("connection", (socket) => {
  socket.join(socket.user.id);
});

function startServerWithPortFallback(startPort) {
  return new Promise((resolve, reject) => {
    let currentPort = startPort;

    const tryListen = () => {
      const onError = (err) => {
        server.off("listening", onListening);
        if (err.code === "EADDRINUSE") {
          currentPort += 1;
          tryListen();
          return;
        }
        reject(err);
      };

      const onListening = () => {
        server.off("error", onError);
        resolve(currentPort);
      };

      server.once("error", onError);
      server.once("listening", onListening);

      server.listen(currentPort);
    };

    tryListen();
  });
}

async function bootstrap() {
  await mongoose.connect(config.mongoUri);
  const runningPort = await startServerWithPortFallback(config.port);
  if (runningPort !== config.port) {
    console.log(`Port ${config.port} is busy, switched to ${runningPort}`);
  }
  console.log(`Server running on port ${runningPort}`);
}

bootstrap().catch((err) => {
  console.error("Failed to start server:", err.message);
  process.exit(1);
});
