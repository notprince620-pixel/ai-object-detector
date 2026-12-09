
require("dotenv").config();

const express = require("express");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: "12mb" }));

async function startServer() {
  if (!process.env.GEMINI_API_KEY) {
    console.error("GEMINI_API_KEY missing. Check your .env file.");
    process.exit(1);
  }

  const { GoogleGenAI } = await import("@google/genai");

  const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY
  });

  // Check whether the server and API key are loaded
  app.get("/api/status", (req, res) => {
    res.json({
      server: "Running",
      apiKeyLoaded: true
    });
  });

  // Send a camera image to Gemini for analysis
  app.post("/api/analyze", async (req, res) => {
    try {
      const { image } = req.body;

      if (!image || typeof image !== "string") {
        return res.status(400).json({
          error: "Please provide an image."
        });
      }

      const match = image.match(
        /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/
      );

      if (!match) {
        return res.status(400).json({
          error: "Invalid image format. Use JPEG, PNG or WEBP."
        });
      }

      const mimeType = match[1];
      const base64Data = match[2];

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash-lite",
        contents: [
          {
            role: "user",
            parts: [
              {
                inlineData: {
                  mimeType: mimeType,
                  data: base64Data
                }
              },
              {
                text: `
                  Analyse this image carefully.

                  Identify the visible objects and explain:
                  1. Object name.
                  2. What the object is.
                  3. Its common uses.
                  4. Important visible features.

                  Explain in simple English.
                  Use headings and bullet points.
                  If you are unsure about an object, say so.
                  Do not guess information that is not visible.
                  Do not identify people or guess their identities.
                `
              }
            ]
          }
        ]
      });

      res.json({
        success: true,
        analysis: response.text || "No explanation was returned."
      });

    } catch (error) {
      console.error("Gemini FULL ERROR:", error);

      res.status(500).json({
        error: "Gemini could not analyse the image. Please try again."
      });
    }
  });

  // Serve the website files
  app.use(express.static(__dirname));

  app.listen(PORT, () => {
    console.log(`AI OBJECT DETECTOR running at http://localhost:${PORT}`);
    console.log("Gemini API key loaded:", true);
  });
}

startServer().catch(error => {
  console.error("Server startup error:", error.message);
});
