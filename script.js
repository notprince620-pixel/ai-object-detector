
const video = document.getElementById("camera");
const canvas = document.getElementById("overlay");
const ctx = canvas.getContext("2d");

const startBtn = document.getElementById("startBtn");
const stopBtn = document.getElementById("stopBtn");
const cameraMessage = document.getElementById("camera-message");

const objectCount = document.getElementById("objectCount");
const results = document.getElementById("results");
const insightText = document.getElementById("insightText");
const historyBox = document.getElementById("history");
const voiceToggle = document.getElementById("voiceToggle");
const clearHistoryBtn = document.getElementById("clearHistory");
const analyzeBtn = document.getElementById("analyzeBtn");
const geminiResult = document.getElementById("geminiResult");

let model = null;
let stream = null;
let scanning = false;
let animationId = null;
let lastSpokenObject = "";
let lastSpeechTime = 0;
let historyItems = [];

async function loadModel() {
  if (model) return model;

  insightText.textContent = "Loading AI model...";

  model = await cocoSsd.load({
    base: "lite_mobilenet_v2"
  });

  return model;
}

async function startCamera() {
  try {
    startBtn.disabled = true;
    cameraMessage.textContent = "Loading AI model...";

    await loadModel();

    stream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: "environment"
      },
      audio: false
    });

    video.srcObject = stream;
    video.style.display = "block";

    await new Promise((resolve) => {
      video.onloadedmetadata = resolve;
    });

    await video.play();

    cameraMessage.style.display = "none";

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    scanning = true;
    startBtn.disabled = true;
    stopBtn.disabled = false;
    analyzeBtn.disabled = false;

    insightText.textContent = "AI is scanning your camera feed.";
    detectObjects();

  } catch (error) {
    console.error(error);

    cameraMessage.style.display = "block";
    cameraMessage.textContent =
      "Camera could not start. Check camera permission and try again.";

    insightText.textContent =
      "Please allow camera access in your browser.";

    startBtn.disabled = false;
  }
}

async function detectObjects() {
  if (!scanning || !model) return;

  try {
    const predictions = await model.detect(video);

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const visiblePredictions = predictions.filter(
      item => item.score >= 0.55
    );

    objectCount.textContent = visiblePredictions.length;

    if (visiblePredictions.length === 0) {
      results.innerHTML =
        '<p class="empty">No clear objects detected. Try another view.</p>';

      insightText.textContent =
        "Keep an object in front of the camera for AI analysis.";
    } else {
      showResults(visiblePredictions);
      drawBoxes(visiblePredictions);
      updateInsight(visiblePredictions);
      updateHistory(visiblePredictions);
      announceObject(visiblePredictions);
    }

  } catch (error) {
    console.error("Detection error:", error);
  }

  if (scanning) {
    animationId = requestAnimationFrame(detectObjects);
  }
}

function drawBoxes(predictions) {
  predictions.forEach(item => {
    const [x, y, width, height] = item.bbox;

    ctx.strokeStyle = "#a78bfa";
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y, width, height);

    const label =
      item.class + " " + Math.round(item.score * 100) + "%";

    ctx.font = "bold 16px Arial";

    const textWidth = ctx.measureText(label).width;

    ctx.fillStyle = "#8b5cf6";
    ctx.fillRect(
      x,
      Math.max(0, y - 27),
      textWidth + 14,
      25
    );

    ctx.fillStyle = "#ffffff";
    ctx.fillText(label, x + 7, Math.max(18, y - 9));
  });
}

function showResults(predictions) {
  results.innerHTML = "";

  predictions.forEach(item => {
    const div = document.createElement("div");
    div.className = "object-item";

    const name = document.createElement("strong");
    name.textContent = capitalize(item.class);

    const confidence = document.createElement("span");
    confidence.className = "confidence";
    confidence.textContent =
      Math.round(item.score * 100) + "% confidence";

    div.appendChild(name);
    div.appendChild(confidence);
    results.appendChild(div);
  });
}

function updateInsight(predictions) {
  const names = [
    ...new Set(predictions.map(item => item.class))
  ];

  insightText.textContent =
    "AI detected: " + names.map(capitalize).join(", ") + ".";
}

function updateHistory(predictions) {
  const now = Date.now();

  predictions.forEach(item => {
    const key = item.class;

    if (!historyItems.includes(key)) {
      historyItems.unshift(key);
      historyItems = historyItems.slice(0, 12);
    }
  });

  historyBox.innerHTML = "";

  if (historyItems.length === 0) {
    historyBox.innerHTML =
      '<p class="empty">Your detection history will appear here.</p>';
    return;
  }

  historyItems.forEach(name => {
    const div = document.createElement("div");
    div.className = "history-item";
    div.textContent = capitalize(name);
    historyBox.appendChild(div);
  });
}

function announceObject(predictions) {
  if (!voiceToggle.checked) return;

  const firstObject = predictions[0].class;
  const now = Date.now();

  if (
    firstObject === lastSpokenObject &&
    now - lastSpeechTime < 5000
  ) {
    return;
  }

  if (!("speechSynthesis" in window)) return;

  window.speechSynthesis.cancel();

  const message = new SpeechSynthesisUtterance(
    "I detected " + firstObject
  );

  message.rate = 1;
  message.pitch = 1;

  window.speechSynthesis.speak(message);

  lastSpokenObject = firstObject;
  lastSpeechTime = now;
}

function capitalize(text) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function stopCamera() {
  scanning = false;

  if (animationId) {
    cancelAnimationFrame(animationId);
    animationId = null;
  }

  if (stream) {
    stream.getTracks().forEach(track => track.stop());
    stream = null;
  }

  video.srcObject = null;
  video.style.display = "none";

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  cameraMessage.style.display = "block";
  cameraMessage.textContent = "Camera is stopped";

  objectCount.textContent = "0";
  results.innerHTML =
    '<p class="empty">Camera stopped.</p>';

  insightText.textContent =
    "Start the camera when you are ready.";

  startBtn.disabled = false;
  stopBtn.disabled = true;
  analyzeBtn.disabled = true;

  if ("speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
}

startBtn.addEventListener("click", startCamera);
stopBtn.addEventListener("click", stopCamera);

clearHistoryBtn.addEventListener("click", () => {
  historyItems = [];
  historyBox.innerHTML =
    '<p class="empty">Your detection history will appear here.</p>';
});

stopBtn.disabled = true;

async function analyzeWithGemini() {
  if (!stream || !video.videoWidth) {
    geminiResult.textContent = "Please start the camera first.";
    return;
  }

  try {
    analyzeBtn.disabled = true;
    analyzeBtn.textContent = "ANALYSING IMAGE...";

    geminiResult.textContent =
      "Gemini is analysing your image. Please wait...";

    // Capture one frame from the camera
    const captureCanvas = document.createElement("canvas");

    const maxWidth = 960;
    const scale = Math.min(1, maxWidth / video.videoWidth);

    captureCanvas.width = Math.round(video.videoWidth * scale);
    captureCanvas.height = Math.round(video.videoHeight * scale);

    const captureContext = captureCanvas.getContext("2d");

    captureContext.drawImage(
      video,
      0,
      0,
      captureCanvas.width,
      captureCanvas.height
    );

    const image = captureCanvas.toDataURL("image/jpeg", 0.75);

    // Send image to our secure backend
    const response = await fetch("/api/analyze", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ image })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Gemini analysis failed.");
    }

    geminiResult.textContent = data.analysis;

  } catch (error) {
    console.error("Gemini analysis error:", error);

    geminiResult.textContent =
      "Error: " + error.message;

  } finally {
    analyzeBtn.disabled = !stream;
    analyzeBtn.textContent = "✦ SCAN & ANALYZE WITH GEMINI";
  }
}

analyzeBtn.addEventListener("click", analyzeWithGemini);
