const express = require("express");

const app = express();
app.use(express.json({ limit: "10mb" }));

const PORT = process.env.PORT || 3000;
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

app.get("/", (req, res) => {
  res.json({
    status: "ok",
    model: "gemini-3.5-flash"
  });
});

app.post("/v1/chat/completions", async (req, res) => {
  try {
    if (!GEMINI_API_KEY) {
      return res.status(500).json({
        error: "GEMINI_API_KEY is not configured"
      });
    }

    const messages = req.body.messages || [];

    const contents = messages
      .filter(m => m && m.content)
      .map(m => ({
        role: m.role === "assistant" ? "model" : "user",
        parts: [
          {
            text: Array.isArray(m.content)
              ? m.content
                  .filter(x => x.type === "text")
                  .map(x => x.text)
                  .join("\n")
              : String(m.content)
          }
        ]
      }));

    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": GEMINI_API_KEY
        },
        body: JSON.stringify({
          contents
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      return res.status(response.status).json({
        error: data
      });
    }

    const text =
      data.candidates?.[0]?.content?.parts
        ?.map(part => part.text || "")
        .join("") || "";

    res.json({
      id: "gemini-proxy",
      object: "chat.completion",
      created: Math.floor(Date.now() / 1000),
      model: "gemini-3.5-flash",
      choices: [
        {
          index: 0,
          message: {
            role: "assistant",
            content: text
          },
          finish_reason: "stop"
        }
      ]
    });

  } catch (error) {
    console.error(error);

    res.status(500).json({
      error: {
        message: error.message
      }
    });
  }
});

app.listen(PORT, () => {
  console.log(`Gemini proxy running on port ${PORT}`);
});
