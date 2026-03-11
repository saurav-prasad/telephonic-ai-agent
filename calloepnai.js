const axios = require("axios");
require('dotenv').config()

const OPENAI_SECRET_KEY = process.env.OPENAI_SECRET_KEY
const OPENAI_API_URL = process.env.OPENAI_API_URL

async function callHunchAI(prompt) {
    try {
        const request = {
            messages: [
                {
                    role: "system",
                    content: prompt,
                },
            ],
            max_tokens: 3000,
        };

        console.log("Prompt for the request:", prompt);

        const response = await axios.post(
            OPENAI_API_URL, // same as your `api`
            request,
            {
                headers: {
                    "Authorization": `Bearer ${OPENAI_SECRET_KEY}`,
                    "Content-Type": "application/json",
                },
            }
        );

        return response.data;

    } catch (error) {
        console.error("Error calling OpenAI:", error.response?.data || error.message);
        throw error;
    }
}

module.exports = callHunchAI;
