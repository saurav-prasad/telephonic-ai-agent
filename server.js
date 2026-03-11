const express = require("express");
const cors = require("cors");

const app = express();
const port = 3000;

// middleware
app.use(cors())
app.use(express.json())
app.use(express.urlencoded({ extended: false }))

// routes
app.use('/api', require('./controller.js'))

app.listen(port, () => {
    console.log("Server running on port ", port);
});