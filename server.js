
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
  Act as a professional AI object identification and analysis expert.

  Carefully examine the provided image and identify all clearly visible objects.

  For EACH identified object, create a detailed and professional report using this exact structure:

  1. OBJECT NAME
  Give the correct and specific object name.

  2. OBJECT OVERVIEW
  Explain what the object is and its main purpose in clear, professional English.

  3. KEY FEATURES
  Describe its visible characteristics, shape, structure, design and components.

  4. PRIMARY FUNCTIONS
  Explain the main functions of the object in numbered points.

  5. COMMON USES AND APPLICATIONS
  Explain where and how the object is commonly used, with practical examples.

  6. MATERIAL AND CONSTRUCTION
  Describe the likely material only when supported by visible evidence.
  Clearly mention when the material cannot be confirmed.

  7. HOW IT WORKS
  Explain its basic working principle when applicable.
  Do not invent technical details.

  8. INTERESTING FACTS
  Include up to three relevant and accurate facts.

  9. FINAL SUMMARY
  Give a concise professional conclusion.

  IMPORTANT INSTRUCTIONS:
  - Use clear, professional and informative English.
  - Explain each section in meaningful detail.
  - Use numbered points and bullet points wherever appropriate.
  - Avoid overly short or generic answers.
  - Avoid unnecessary repetition.
  - Analyse only what is visible or reliably known.
  - Never invent specifications, materials or functions.
  - If uncertain, clearly state the uncertainty.
  - If multiple objects are visible, analyse each separately.
  - Do not identify people or guess anyone's identity.
  - Keep the report well-organized and easy to understand.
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
