exports.handler = async function (event) {
  const headers = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Content-Type": "application/json"
  };

  if (event.httpMethod === "OPTIONS") {
    return { statusCode: 204, headers, body: "" };
  }

  if (event.httpMethod !== "POST") {
    return {
      statusCode: 405,
      headers,
      body: JSON.stringify({ error: "Method Not Allowed" })
    };
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({
        error: "Server par GEMINI_API_KEY set nahi hai. Netlify Environment Variables me GEMINI_API_KEY add karein."
      })
    };
  }

  try {
    const { promptText, systemInstruction, useSearch } = JSON.parse(event.body || "{}");
    if (!promptText) {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({ error: "Prompt text missing" })
      };
    }

    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(apiKey)}`;
    const basePayload = {
      systemInstruction: { parts: [{ text: systemInstruction || "" }] },
      contents: [{ role: "user", parts: [{ text: promptText }] }],
      generationConfig: { temperature: 0.25 }
    };

    if (useSearch) {
      try {
        const searchRes = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...basePayload, tools: [{ google_search: {} }] })
        });
        if (searchRes.ok) {
          const data = await searchRes.json();
          const candidate = data.candidates?.[0];
          return {
            statusCode: 200,
            headers,
            body: JSON.stringify({
              text: candidate?.content?.parts?.map(p => p.text || "").join("") || "No response generated.",
              groundingMetadata: candidate?.groundingMetadata || null
            })
          };
        }
      } catch (e) {}
    }

    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(basePayload)
    });

    const data = await res.json();
    if (!res.ok) {
      return {
        statusCode: res.status,
        headers,
        body: JSON.stringify({ error: data.error?.message || "Gemini API error" })
      };
    }

    const candidate = data.candidates?.[0];
    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({
        text: candidate?.content?.parts?.map(p => p.text || "").join("") || "No response generated.",
        groundingMetadata: candidate?.groundingMetadata || null
      })
    };
  } catch (err) {
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ error: err.message || "Internal Server Error" })
    };
  }
};
