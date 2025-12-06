// server.js
// Version 2.0: With Strategy (SMA-20)
// Calculates the average of the last 20 minutes of Closing Prices.

const express = require("express");
const path = require("path");
const fs = require("fs");

// Use dynamic import for node-fetch
const fetch = (...args) => import("node-fetch").then(({ default: fetch }) => fetch(...args));

const app = express();
const PORT = 3000;
const CSV_PATH = path.join(__dirname, "nifty_data.csv");

const SAMPLE_INTERVAL_MS = 5000; // Check faster (every 5 seconds)
// We fetch 1 day of data to ensure we have enough history for the average
const YAHOO_URL = "https://query1.finance.yahoo.com/v8/finance/chart/%5ENSEI?interval=1m&range=1d";

// ---------- HELPERS ----------
function calculateSMA(dataArray, period) {
    if (dataArray.length < period) return null; // Not enough data
    // Take the last 'period' items
    const slice = dataArray.slice(-period);
    // Add them up
    const sum = slice.reduce((a, b) => a + b, 0);
    // Divide by period
    return sum / period;
}

// ---------- CORE LOGIC ----------
async function getStockData() {
    try {
        const resp = await fetch(YAHOO_URL, { headers: { "User-Agent": "node.js" } });
        const json = await resp.json();
        const result = json?.chart?.result?.[0];

        if (!result) return null;

        const quotes = result.indicators.quote[0];
        const closes = quotes.close; // This is the array of Closing Prices

        // Filter out null values (sometimes Yahoo gives empty data in the middle)
        const cleanCloses = closes.filter(price => price !== null && price !== undefined);

        // 1. Get Current Price (The last one in the list)
        const currentPrice = cleanCloses[cleanCloses.length - 1];

        // 2. Calculate Strategy (SMA 20)
        // We take the average of the last 20 closing prices
        const sma20 = calculateSMA(cleanCloses, 20);

        // 3. Decide Signal
        let signal = "HOLD"; // Default
        let signalColor = "grey";

        if (sma20) {
            if (currentPrice > sma20) {
                signal = "BUY";
                signalColor = "green"; // Price is above average
            } else {
                signal = "SELL";
                signalColor = "red";   // Price is below average
            }
        }

        return {
            price: currentPrice,
            sma: sma20,
            signal: signal,
            color: signalColor,
            time: new Date().toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata" })
        };

    } catch (err) {
        console.error("Error:", err.message);
        return null;
    }
}

// ---------- ROUTES ----------
app.get("/nifty", async (req, res) => {
    const data = await getStockData();
    if (data) {
        console.log(`📊 Price: ${data.price.toFixed(2)} | Avg: ${data.sma.toFixed(2)} | Signal: ${data.signal}`);
        res.json(data);
    } else {
        res.status(500).json({ error: "No Data" });
    }
});

app.listen(PORT, () => {
    console.log(`🚀 Strategy Server running on http://localhost:${PORT}`);
});