const express = require("express");
const axios = require("axios");
const { inference, routePrompt, rateLimiterStats } = require("../controllers/inference.controller");

const router = express.Router();

router.post("/", inference);
router.post("/route", routePrompt);
router.get("/rate-limiter/stats", rateLimiterStats);

// Proxy stats and cache clearing to the inference service
const python = process.env.INFERENCE_SERVICE_URL || "http://localhost:8000";
const proxy = (method, path) => async (req, res) => {
  try {
    const { data } = await axios({ method, url: `${python}${path}`, timeout: 10000 });
    res.json(data);
  } catch (error) {
    res.status(502).json({ success: false, error: "Inference service unavailable" });
  }
};
router.get("/stats", proxy("get", "/stats"));
router.post("/cache/clear", proxy("post", "/cache/clear"));

module.exports = router;