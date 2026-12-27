const express = require("express");
const axios = require("axios");

const router = express.Router();
const INFERENCE_URL = process.env.INFERENCE_SERVICE_URL || "http://localhost:8000";

router.get("/documents", async (req, res) => {
  try {
    const response = await axios.get(`${INFERENCE_URL}/rag/documents`);
    res.json(response.data);
  } catch (err) {
    res.status(502).json({ success: false, error: err.message });
  }
});

router.post("/documents", async (req, res) => {
  try {
    const response = await axios.post(`${INFERENCE_URL}/rag/documents`, req.body);
    res.status(201).json(response.data);
  } catch (err) {
    const status = err.response?.status || 502;
    res.status(status).json(err.response?.data || { success: false, error: err.message });
  }
});

router.delete("/documents/:id", async (req, res) => {
  try {
    const response = await axios.delete(`${INFERENCE_URL}/rag/documents/${encodeURIComponent(req.params.id)}`);
    res.json(response.data);
  } catch (err) {
    const status = err.response?.status || 502;
    res.status(status).json(err.response?.data || { success: false, error: err.message });
  }
});

router.post("/search", async (req, res) => {
  try {
    const response = await axios.post(`${INFERENCE_URL}/rag/search`, req.body);
    res.json(response.data);
  } catch (err) {
    const status = err.response?.status || 502;
    res.status(status).json(err.response?.data || { success: false, error: err.message });
  }
});

module.exports = router;
