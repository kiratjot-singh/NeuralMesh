require("dotenv").config();

const express = require("express");
const cors = require("cors");

const inferenceRoutes = require("./routes/inference.route");
const mcpRoutes = require("./routes/mcp.route");
const ragRoutes = require("./routes/rag.route");
const logger = require("./config/logger");
const loggerMiddleware = require("./middlewares/logger.middleware");

const app = express();

// Accept only local requests from the dashboard
const allowedOrigins = ["http://localhost:5173", "http://127.0.0.1:5173"];
app.use((req, res, next) => {
  const { origin } = req.headers;
  const localHost = ["localhost", "127.0.0.1"].includes(req.hostname);
  if (!localHost || (origin && !allowedOrigins.includes(origin))) {
    return res.status(403).json({ success: false, error: "Forbidden" });
  }
  next();
});
app.use(cors({ origin: allowedOrigins }));
app.use(express.json());
app.use(loggerMiddleware);

app.get("/health", (req, res) => {
  res.json({
    status: "healthy",
    service: "neuralmesh-gateway",
  });
});

app.use("/api/v1/inference", inferenceRoutes);
app.use("/api/v1/mcp", mcpRoutes);
app.use("/api/v1/rag", ragRoutes);

const PORT = process.env.PORT || 3000;

// HOST is set only inside Docker, where the port is published to 127.0.0.1
app.listen(PORT, process.env.HOST || "127.0.0.1", () => {
  logger.info(`NeuralMesh Gateway running on port ${PORT}`);
});