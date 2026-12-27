const inferenceService = require("../services/inference.service");
const logger = require("../config/logger");

async function inference(req, res) {
  try {
    const { prompt, tier = "FAST", stream = false } = req.body;

    if (!prompt || typeof prompt !== "string" || !prompt.trim()) {
      return res.status(400).json({
        success: false,
        error: "A non-empty prompt is required",
      });
    }

    if (stream) {
      // Set EventStream headers
      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");

      const responseStream = await inferenceService.runInferenceStream(
        prompt.trim(),
        tier
      );

      responseStream.data.on("data", (chunk) => {
        res.write(chunk);
      });

      responseStream.data.on("end", () => {
        res.end();
      });

      responseStream.data.on("error", (err) => {
        logger.error(err, "Gateway stream forward error");
        res.end();
      });
    } else {
      const result = await inferenceService.runInference(
        prompt.trim(),
        tier
      );
      return res.status(200).json(result);
    }
  } catch (error) {
    logger.error(error, "Inference error");

    if (!res.headersSent) {
      return res.status(500).json({
        success: false,
        error: "Inference request failed",
      });
    } else {
      res.end();
    }
  }
}

async function routePrompt(req, res) {
  try {
    const { prompt } = req.body;
    if (!prompt || typeof prompt !== "string" || !prompt.trim()) {
      return res.status(400).json({
        success: false,
        error: "A non-empty prompt is required",
      });
    }
    const result = await inferenceService.getRoute(prompt.trim());
    return res.status(200).json(result);
  } catch (error) {
    logger.error(error, "Route prediction error");
    return res.status(500).json({
      success: false,
      error: "Route prediction failed",
    });
  }
}

async function rateLimiterStats(req, res) {
  try {
    const stats = await inferenceService.getRateLimiterStats();
    return res.status(200).json(stats);
  } catch (error) {
    logger.error(error, "Error fetching rate limiter stats");
    return res.status(500).json({
      success: false,
      error: "Failed to retrieve rate limiter statistics",
    });
  }
}

module.exports = {
  inference,
  routePrompt,
  rateLimiterStats,
};