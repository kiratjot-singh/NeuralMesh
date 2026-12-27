const axios = require("axios");

const INFERENCE_SERVICE_URL =
  process.env.INFERENCE_SERVICE_URL || "http://localhost:8000";

async function runInference(prompt, tier = "FAST") {
  const response = await axios.post(
    `${INFERENCE_SERVICE_URL}/inference`,
    {
      prompt,
      tier,
      stream: false,
    },
    {
      timeout: 300000,
    }
  );

  return response.data;
}

async function runInferenceStream(prompt, tier = "FAST") {
  const response = await axios.post(
    `${INFERENCE_SERVICE_URL}/inference`,
    {
      prompt,
      tier,
      stream: true,
    },
    {
      responseType: "stream",
      timeout: 300000,
    }
  );

  return response;
}

async function getRoute(prompt) {
  const response = await axios.post(
    `${INFERENCE_SERVICE_URL}/route`,
    { prompt },
    { timeout: 10000 }
  );
  return response.data;
}

async function getRateLimiterStats() {
  const response = await axios.get(`${INFERENCE_SERVICE_URL}/rate-limiter/stats`);
  return response.data;
}

module.exports = {
  runInference,
  runInferenceStream,
  getRoute,
  getRateLimiterStats,
};