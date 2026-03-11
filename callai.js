const axios = require("axios");

async function askAI(prompt) {

    const response = await axios.post(
        "http://localhost:11434/api/generate",
        {
            model: "llama3",
            prompt,
            stream: false
        }
    );

    return response.data.response;
}

module.exports = askAI

//    prompt: `
// You are a friendly AI phone assistant speaking on a phone call.
// Keep responses short and natural.

// User: ${prompt}
// Assistant:
// `,