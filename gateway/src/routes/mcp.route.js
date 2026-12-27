const express = require("express");
const fs = require("fs");
const path = require("path");
const os = require("os");

const router = express.Router();
const desktop = path.join(os.homedir(), "Desktop");

// Only the Desktop and folders directly inside it can be reached
const desktopPath = (folder) => (folder ? path.join(desktop, path.basename(String(folder))) : desktop);

router.get("/filesystem/list", (req, res) => {
  try {
    const target = desktopPath(req.query.path || req.query.folder);
    const files = fs.readdirSync(fs.realpathSync(target)).filter((f) => !f.startsWith("."));
    res.json({ success: true, directory: target, files });
  } catch {
    res.status(404).json({ success: false, error: "Folder not found on your Desktop" });
  }
});

router.post("/filesystem/create-file", (req, res) => {
  const { filename, content = "" } = req.body || {};
  const safeName = path.basename(String(filename || "").trim());
  if (!/^[\w\- ]+\.(txt|md|csv|json)$/i.test(safeName)) {
    return res.status(400).json({ success: false, error: "Use a .txt, .md, .csv or .json file name" });
  }
  try {
    const fullPath = path.join(desktop, safeName);
    fs.writeFileSync(fullPath, String(content), { encoding: "utf8", flag: "wx" }); // never overwrites
    res.json({ success: true, filename: safeName, path: fullPath });
  } catch (err) {
    const error = err.code === "EEXIST" ? "That file already exists" : "Could not create the file";
    res.status(400).json({ success: false, error });
  }
});

router.post("/github/repos", async (req, res) => {
  const { token } = req.body || {};
  if (!token || typeof token !== "string") {
    return res.status(400).json({ success: false, error: "GitHub token is required" });
  }
  try {
    const response = await fetch("https://api.github.com/user/repos?sort=updated&per_page=20", {
      headers: { Authorization: `Bearer ${token.trim()}`, "User-Agent": "NeuralMesh-Gateway" },
    });
    const data = await response.json();
    if (!response.ok) {
      return res.status(response.status).json({ success: false, error: data.message });
    }
    const repos = data.map((r) => ({ name: r.full_name, private: r.private, language: r.language, url: r.html_url }));
    res.json({ success: true, repos });
  } catch {
    res.status(500).json({ success: false, error: "GitHub request failed" });
  }
});

// JSON-RPC 2.0 MCP endpoint (initialize, tools/list, tools/call)
const MCP_TOOLS = [
  {
    name: "filesystem_list",
    description: "List visible files inside the Desktop folder or a direct subfolder of Desktop.",
    inputSchema: {
      type: "object",
      properties: {
        folder: { type: "string", description: "Optional direct subfolder name inside Desktop" },
      },
    },
  },
  {
    name: "filesystem_create_file",
    description: "Create a new .txt, .md, .csv, or .json file on Desktop without overwriting existing files.",
    inputSchema: {
      type: "object",
      properties: {
        filename: { type: "string" },
        content: { type: "string" },
      },
      required: ["filename"],
    },
  },
  {
    name: "github_list_repos",
    description: "List up to 20 recently updated repositories for an authenticated GitHub token.",
    inputSchema: {
      type: "object",
      properties: {
        token: { type: "string" },
      },
      required: ["token"],
    },
  },
];

router.post("/rpc", async (req, res) => {
  const { jsonrpc, id = null, method, params = {} } = req.body || {};
  if (jsonrpc !== "2.0" || !method) {
    return res.status(400).json({
      jsonrpc: "2.0",
      id,
      error: { code: -32600, message: "Invalid JSON-RPC 2.0 request" },
    });
  }

  if (method === "initialize") {
    return res.json({
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: "2024-11-05",
        serverInfo: { name: "neuralmesh-mcp-gateway", version: "1.0.0" },
        capabilities: { tools: {} },
      },
    });
  }

  if (method === "tools/list") {
    return res.json({
      jsonrpc: "2.0",
      id,
      result: { tools: MCP_TOOLS },
    });
  }

  if (method === "tools/call") {
    const { name, arguments: args = {} } = params;
    try {
      if (name === "filesystem_list") {
        const target = desktopPath(args.folder);
        const files = fs.readdirSync(fs.realpathSync(target)).filter((f) => !f.startsWith("."));
        return res.json({
          jsonrpc: "2.0",
          id,
          result: { content: [{ type: "text", text: JSON.stringify({ directory: target, files }, null, 2) }] },
        });
      }
      if (name === "filesystem_create_file") {
        const safeName = path.basename(String(args.filename || "").trim());
        if (!/^[\w\- ]+\.(txt|md|csv|json)$/i.test(safeName)) {
          return res.json({
            jsonrpc: "2.0",
            id,
            error: { code: -32602, message: "Use a .txt, .md, .csv or .json file name" },
          });
        }
        const fullPath = path.join(desktop, safeName);
        fs.writeFileSync(fullPath, String(args.content || ""), { encoding: "utf8", flag: "wx" });
        return res.json({
          jsonrpc: "2.0",
          id,
          result: { content: [{ type: "text", text: JSON.stringify({ filename: safeName, path: fullPath }) }] },
        });
      }
      if (name === "github_list_repos") {
        if (!args.token || typeof args.token !== "string") {
          return res.json({
            jsonrpc: "2.0",
            id,
            error: { code: -32602, message: "GitHub token is required" },
          });
        }
        const response = await fetch("https://api.github.com/user/repos?sort=updated&per_page=20", {
          headers: { Authorization: `Bearer ${args.token.trim()}`, "User-Agent": "NeuralMesh-Gateway" },
        });
        const data = await response.json();
        if (!response.ok) {
          return res.json({
            jsonrpc: "2.0",
            id,
            error: { code: -32000, message: data.message || "GitHub API error" },
          });
        }
        const repos = data.map((r) => ({ name: r.full_name, private: r.private, language: r.language, url: r.html_url }));
        return res.json({
          jsonrpc: "2.0",
          id,
          result: { content: [{ type: "text", text: JSON.stringify({ repos }, null, 2) }] },
        });
      }
      return res.json({
        jsonrpc: "2.0",
        id,
        error: { code: -32601, message: `Unknown tool: ${name}` },
      });
    } catch (err) {
      return res.json({
        jsonrpc: "2.0",
        id,
        error: { code: -32000, message: err.message || "Tool execution failed" },
      });
    }
  }

  return res.json({
    jsonrpc: "2.0",
    id,
    error: { code: -32601, message: `Method not found: ${method}` },
  });
});

module.exports = router;
