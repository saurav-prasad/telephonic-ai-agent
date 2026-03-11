const express = require('express')
const { VoiceResponse } = require("twilio").twiml;
const askAI = require("./callai.js")
const callGemini = require("./callgemini.js")

require('dotenv').config()

const ACCOUNT_SID = process.env.ACCOUNT_SID
const AUTH_TOKEN = process.env.AUTH_TOKEN
const NGROK_URL = "https://804d-103-5-135-110.ngrok-free.app"

const client = require("twilio")(ACCOUNT_SID, AUTH_TOKEN);
const geminiPromptHistory = []
const callMemory = {}

const router = express.Router()

router.post("/callai", async (req, res) => {
    let success = true;

    try {

        const prompt = req.body.prompt

        console.log("User prompt: ", prompt)
        // const aiReply = await askAI(prompt);
        // console.log("AI:", aiReply);

        geminiPromptHistory.push(
            { role: "user", content: prompt },
        )
        const response = await callGemini({
            systemPrompt: "You are a friendly AI phone assistant speaking on a phone call. Keep responses with human touch short and natural.",
            prompt: prompt,
            history: geminiPromptHistory,
        });
        geminiPromptHistory.push(
            { role: "model", content: response },
        )
        console.log("AI response: ", response)

        // console.log("gemini response => ", response)
        res.send({
            success,
            message: "Processed successfully",
            data: response
            // data: aiReply
        });

    } catch (error) {
        success = false;
        res.status(500).send({
            success,
            message: "Internal server error occurred",
            data: error
        })
    }
});

router.post("/callme", async (req, res) => {
    let success = true;

    try {

        const result = await client.calls.create({
            url: `${NGROK_URL}/api/voice`,
            to: "+919064007452",
            from: "+13376074547",
            statusCallback: `${NGROK_URL}/api/call-ended`,
            statusCallbackEvent: ["completed"]
        });

        // console.log("/callme result => ", result)

        res.send({
            success: true,
            callSid: result.sid
        })

    } catch (error) {
        success = false;
        res.status(500).send({
            success,
            message: "Internal server error occurred",
            data: error
        })
    }
});

router.post("/process", async (req, res) => {
    let success = true;

    try {

        // const speech = req.body.SpeechResult;
        const speech = req.body.SpeechResult;
        const callSid = req.body.CallSid;
        if (!callMemory[callSid]) {
            callMemory[callSid] = [];
        }

        const history = callMemory[callSid];

        if (!speech) {
            const twiml = new VoiceResponse();
            twiml.say("Sorry, I didn't catch that. Could you repeat?");
            twiml.redirect("/api/voice");

            res.type("text/xml");
            return res.send(twiml.toString());
        }

        console.log("User said:", speech);

        // const aiReply = await askAI(speech);

        // console.log("AI:", aiReply);

        history.push({
            role: "user",
            content: speech
        });

        const response = await callGemini({
            // prompt: speech,
            systemPrompt:
                "You are a friendly AI phone assistant. Keep responses short (1–20 sentences), natural, and conversational.",
            history
        });

        history.push({
            role: "model",
            content: response
        });

        if (history.length > 10) {
            history.splice(0, history.length - 10);
        }

        console.log("AI response: ", response)

        const twiml = new VoiceResponse();

        twiml.say(
            { voice: "Polly.Joanna" },
            response
        );
        twiml.redirect("/api/voice");

        res.type("text/xml");

        res.send(twiml.toString());
    } catch (error) {
        success = false
        res.status(500).send({
            success,
            message: "Internal server error occurred",
            data: error
        })
    }
});


router.post("/voice", async (req, res) => {
    let success = true;

    try {

        const callSid = req.body.CallSid;

        const twiml = new VoiceResponse();

        if (!callMemory[callSid]) {
            callMemory[callSid] = [];
            twiml.say("Hello Saurav. I am your AI assistant.");
        }

        twiml.gather({
            input: "speech",
            action: "/api/process",
            method: "POST",
            speechTimeout: "auto"
        });

        res.type("text/xml");
        res.send(twiml.toString());

    } catch (error) {
        success = false
        res.status(500).send({
            success,
            message: "Internal server error occurred",
            data: error
        })
    }
});

router.post("/call-ended", (req, res) => {

    const callSid = req.body.CallSid;

    delete callMemory[callSid];

    res.send("memory cleared");
});


module.exports = router