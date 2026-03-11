app.post("/process", (req, res) => {

    const speech = req.body.SpeechResult;

    const twiml = new VoiceResponse();

    twiml.say("You said " + speech);

    twiml.redirect("/voice");

    res.type("text/xml");
    res.send(twiml.toString());
});