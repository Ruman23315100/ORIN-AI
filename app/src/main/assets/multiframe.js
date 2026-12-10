
/* ORIN AI V7
   Multi-Timeframe Analysis Engine
   Read-only technical analysis
*/

(function () {
    "use strict";

    const VERSION = "7.0.0";

    const FRAMES = {
        M1: 60000,
        M3: 180000,
        M5: 300000,
        M15: 900000,
        M30: 1800000,
        H1: 3600000,
        H4: 14400000
    };

    const GROUPS = {
        M1: ["M1", "M5", "M15"],
        M3: ["M3", "M15", "M30"],
        M5: ["M5", "M15", "H1"],
        M15: ["M15", "M30", "H1"],
        M30: ["M30", "H1", "H4"],
        H1: ["H1", "H4"],
        H4: ["H4"]
    };

    function noTrade(reason, details = []) {
        return {
            success: false,
            version: VERSION,
            bias: "NO TRADE",
            score: 0,
            reason,
            details,
            analyzedAt: Date.now(),
            voiceBN:
                "অরিন বিশ্লেষণ। পর্যাপ্ত নিশ্চিতকরণ নেই। অপেক্ষা করুন।",
            voiceEN:
                "ORIN analysis. Insufficient confirmation. No trade."
        };
    }

    function normalize(symbol) {
        return String(symbol || "")
            .toUpperCase()
            .replace(/[^A-Z0-9]/g, "");
    }

    function ema(values, period) {
        if (values.length < period) {
            return null;
        }

        const k = 2 / (period + 1);

        let result = values
            .slice(0, period)
            .reduce((a, b) => a + b, 0) / period;

        for (let i = period; i < values.length; i++) {
            result = values[i] * k + result * (1 - k);
        }

        return result;
    }

    function atr(rows, period = 14) {
        if (rows.length <= period) {
            return null;
        }

        const ranges = [];

        for (let i = 1; i < rows.length; i++) {
            const high = rows[i][2];
            const low = rows[i][3];
            const previous = rows[i - 1][4];

            ranges.push(Math.max(
                high - low,
                Math.abs(high - previous),
                Math.abs(low - previous)
            ));
        }

        let result = ranges
            .slice(0, period)
            .reduce((a, b) => a + b, 0) / period;

        for (let i = period; i < ranges.length; i++) {
            result =
                (result * (period - 1) + ranges[i]) / period;
        }

        return result;
    }

    function candlePattern(rows) {
        if (rows.length < 2) {
            return "Unavailable";
        }

        const a = rows[rows.length - 2];
        const b = rows[rows.length - 1];

        const open = b[1];
        const high = b[2];
        const low = b[3];
        const close = b[4];

        const body = Math.abs(close - open);
        const range = high - low;

        if (range <= 0) {
            return "Flat candle";
        }

        const upper = high - Math.max(open, close);
        const lower = Math.min(open, close) - low;

        if (body <= range * 0.1) {
            return "Doji";
        }

        if (
            a[4] < a[1] &&
            close > open &&
            open <= a[4] &&
            close >= a[1]
        ) {
            return "Bullish Engulfing";
        }

        if (
            a[4] > a[1] &&
            close < open &&
            open >= a[4] &&
            close <= a[1]
        ) {
            return "Bearish Engulfing";
        }

        if (
            lower >= body * 2 &&
            upper <= body
        ) {
            return "Long Lower Wick";
        }

        if (
            upper >= body * 2 &&
            lower <= body
        ) {
            return "Long Upper Wick";
        }

        return "No clear pattern";
    }

    function prepare(data, frame, symbol, now) {
        if (!data || data.success !== true) {
            throw new Error(frame + ": Data unavailable");
        }

        if (data.timeframe !== frame) {
            throw new Error(frame + ": Timeframe mismatch");
        }

        if (
            normalize(data.symbol) !== normalize(symbol)
        ) {
            throw new Error(frame + ": Symbol mismatch");
        }

        if (
            !["Twelve Data", "Binance Spot"]
                .includes(data.source)
        ) {
            throw new Error(frame + ": Unsupported source");
        }

        const received = Number(data.receivedAt);

        if (
            !Number.isFinite(received) ||
            received > now + 5000 ||
            now - received > 600000
        ) {
            throw new Error(frame + ": Stale provider data");
        }

        if (!Array.isArray(data.candles)) {
            throw new Error(frame + ": Missing candles");
        }

        const duration = FRAMES[frame];

        const rows = data.candles
            .filter(r =>
                Array.isArray(r) &&
                r.length >= 5 &&
                r.slice(0, 5).every(v =>
                    v !== null &&
                    v !== "" &&
                    Number.isFinite(Number(v))
                )
            )
            .map(r => r.slice(0, 5).map(Number))
            .filter(r =>
                r[0] > 0 &&
                r[0] + duration <= now &&
                r[3] > 0 &&
                r[2] >= Math.max(r[1], r[4]) &&
                r[3] <= Math.min(r[1], r[4])
            )
            .sort((a, b) => a[0] - b[0])
            .filter((r, i, all) =>
                i === 0 || r[0] !== all[i - 1][0]
            );

        if (rows.length < 60) {
            throw new Error(
                frame + ": At least 60 closed candles required"
            );
        }

        const last = rows[rows.length - 1];

        if (now - (last[0] + duration) > duration * 2) {
            throw new Error(frame + ": Latest candle is stale");
        }

        return rows;
    }

    function inspect(data, frame, symbol, now) {
        const rows = prepare(data, frame, symbol, now);

        const closes = rows.map(r => r[4]);

        const e9 = ema(closes, 9);
        const e21 = ema(closes, 21);
        const e50 = ema(closes, 50);

        const last = rows[rows.length - 1];
        const price = last[4];

        const volatility = atr(rows, 14);

        let trend = "NEUTRAL";

        if (e9 > e21 && e21 > e50 && price > e21) {
            trend = "BULLISH";
        }

        if (e9 < e21 && e21 < e50 && price < e21) {
            trend = "BEARISH";
        }

        const strength = volatility > 0
            ? Math.abs(e9 - e50) / volatility
            : 0;

        const candleRange = last[2] - last[3];

        const abnormalVolatility =
            volatility <= 0 ||
            candleRange > volatility * 3;

        return {
            frame,
            source: data.source,
            trend,
            price,
            ema9: e9,
            ema21: e21,
            ema50: e50,
            atr: volatility,
            strength,
            abnormalVolatility,
            pattern: candlePattern(rows),
            candleTime: last[0]
        };
    }

    function getFrames(baseFrame, market) {
        const selected = GROUPS[baseFrame];

        if (!selected) {
            return [];
        }

        if (market === "Forex" && baseFrame === "M3") {
            return [];
        }

        return selected.slice();
    }

    function analyze(input) {
        try {
            if (!input || !input.symbol) {
                return noTrade("Invalid analysis request");
            }

            const symbol = input.symbol;
            const baseFrame = input.baseFrame;
            const market = input.market;

            if (!["Forex", "Crypto"].includes(market)) {
                return noTrade("Unsupported market");
            }

            const required = getFrames(baseFrame, market);

            if (required.length < 2) {
                return noTrade(
                    "Multiple supported timeframes required"
                );
            }

            if (!input.datasets) {
                return noTrade("Missing timeframe datasets");
            }

            const now = Date.now();

            const results = required.map(frame =>
                inspect(
                    input.datasets[frame],
                    frame,
                    symbol,
                    now
                )
            );

            const expectedSource = market === "Forex"
                ? "Twelve Data"
                : "Binance Spot";

            if (
                results.some(r => r.source !== expectedSource)
            ) {
                return noTrade("Mixed or invalid data sources");
            }

            const base = results[0];

            if (base.trend === "NEUTRAL") {
                return noTrade("Base trend is unclear", results);
            }

            if (results.some(r => r.abnormalVolatility)) {
                return noTrade("Abnormal volatility", results);
            }

            const aligned = results.filter(
                r => r.trend === base.trend
            ).length;

            const alignment = aligned / results.length;

            const averageStrength = results.reduce(
                (sum, r) => sum + Math.min(r.strength, 2),
                0
            ) / results.length;

            let score = Math.round(
                alignment * 70 +
                averageStrength / 2 * 20 +
                10
            );

            score = Math.max(0, Math.min(100, score));

            if (
                alignment < 1 ||
                score < 80 ||
                base.strength < 0.25
            ) {
                return noTrade(
                    "Weak or conflicting timeframe alignment",
                    results
                );
            }

            const bias = base.trend + " BIAS";

            return {
                success: true,
                version: VERSION,
                symbol,
                market,
                baseFrame,
                bias,
                score,
                alignment: Math.round(alignment * 100),
                pattern: base.pattern,
                details: results,
                analyzedAt: now,
                verifiedPrediction: false,
                voiceBN:
                    "অরিন মাল্টি টাইমফ্রেম বিশ্লেষণ। " +
                    symbol + "। " +
                    (base.trend === "BULLISH"
                        ? "ঊর্ধ্বমুখী প্রবণতা। "
                        : "নিম্নমুখী প্রবণতা। ") +
                    "ইন্ডিকেটর সামঞ্জস্য স্কোর " +
                    score +
                    "। এটি নিশ্চিত ট্রেড সিগন্যাল নয়।",
                voiceEN:
                    "ORIN multi-timeframe analysis. " +
                    symbol + ". " +
                    bias + ". Agreement score " +
                    score +
                    ". Not a verified trade signal."
            };

        } catch (error) {
            return noTrade(
                error.message || "Analysis failed"
            );
        }
    }

    window.OrinMultiFrame = Object.freeze({
        version: VERSION,
        getFrames,
        analyze
    });

    console.log("ORIN AI V7 Multi-Timeframe Engine Loaded");

})();

 /* ORIN AI V11.1 ADVANCED MULTI-TIMEFRAME */

(function () {
    "use strict";

    const previous = window.OrinMultiFrame;

    if (!previous ||
        typeof previous.analyze !== "function") {
        return;
    }

    if (previous.version === "11.1.0") {
        return;
    }

    const durations = {
        M1: 60000,
        M3: 180000,
        M5: 300000,
        M15: 900000,
        M30: 1800000,
        H1: 3600000,
        H4: 14400000
    };

    function getFrames(baseFrame, market) {

        return previous.getFrames(
            baseFrame, market
        ).slice().reverse();

    }

    function reject(reason, details) {

        return {
            success: false,
            version: "11.1.0",
            bias: "NO TRADE",
            decision: "WAIT / NO TRADE",
            score: 0,
            alignment: 0,
            reason: reason,
            details: details || [],
            analyzedAt: Date.now(),
            verifiedPrediction: false,
            multiTimeframeVerified: false,

            voiceBN:
                "অরিন বিশ্লেষণ। পর্যাপ্ত নিশ্চিতকরণ নেই। অপেক্ষা করুন।",

            voiceEN:
                "ORIN analysis. " +
                reason +
                ". No trade."
        };
    }

    function analyze(input) {

        try {

            if (!input ||
                !input.symbol ||
                !input.datasets) {

                return reject(
                    "INVALID ANALYSIS REQUEST"
                );
            }

            const now = Date.now();

            const frames =
                previous.getFrames(
                    input.baseFrame,
                    input.market
                );

            if (frames.length < 2) {

                return reject(
                    "MULTIPLE TIMEFRAMES REQUIRED"
                );
            }

            const engine = window.OrinAnalysis;

            if (!engine ||
                engine.version !== "11.0.0" ||
                typeof engine.analyze !==
                    "function") {

                return reject(
                    "V11.0 INTELLIGENCE REQUIRED"
                );
            }

            const expectedSource =
                input.market === "Forex"
                    ? "Twelve Data"
                    : "Binance Spot";

            const details = [];

            let latestReceived = 0;
            let oldestReceived = Infinity;

            for (const frame of frames) {

                const data = input.datasets[frame];

                if (!data ||
                    data.success !== true ||
                    data.source !== expectedSource) {

                    return reject(
                        frame +
                        ": INVALID PROVIDER DATA",
                        details
                    );
                }

                const received =
                    Number(data.receivedAt);

                if (!Number.isFinite(received) ||
                    received > now + 5000 ||
                    now - received > 210000) {

                    return reject(
                        frame + ": STALE DATA",
                        details
                    );
                }

                latestReceived = Math.max(
                    latestReceived,
                    received
                );

                oldestReceived = Math.min(
                    oldestReceived,
                    received
                );
            }

            if (latestReceived - oldestReceived >
                200000) {

                return reject(
                    "EXCESSIVE TIMEFRAME DATA DELAY"
                );
            }

            const baseData =
                input.datasets[input.baseFrame];

            if (Date.now() -
                Number(baseData.receivedAt) > 90000) {

                return reject(
                    "BASE TIMEFRAME DATA STALE"
                );
            }

            const combined =
                previous.analyze(input);

            if (!combined ||
                !combined.success) {

                return reject(
                    combined?.reason ||
                    "TIMEFRAME CONFIRMATION FAILED",
                    combined?.details
                );
            }

            const base =
                engine.analyze(baseData);

            if (!base || !base.success) {

                return reject(
                    base?.reason ||
                    "BASE ANALYSIS FAILED",
                    combined.details
                );
            }

            if (base.bias === "NO TRADE" ||
                !base.technicalFiltersPassed) {

                return reject(
                    base.reason ||
                    "V11.0 RISK FILTER BLOCK",
                    combined.details
                );
            }

            if (base.bias !== combined.bias) {

                return reject(
                    "TIMEFRAME DIRECTION CONFLICT",
                    combined.details
                );
            }

            const duration =
                durations[input.baseFrame];

            if (!duration) {

                return reject(
                    "INVALID BASE TIMEFRAME"
                );
            }

            const candleAge = Date.now() -
                (base.candleTime + duration);

            const entryWindow = Math.min(
                60000,
                duration * 0.25
            );

            if (candleAge < 0 ||
                candleAge > entryWindow) {

                return reject(
                    "LATE ENTRY - WAIT",
                    combined.details
                );
            }

            for (const item of combined.details) {

                const age = Date.now() -
                    (
                        item.candleTime +
                        durations[item.frame]
                    );

                if (!Number.isFinite(age) ||
                    age < 0 ||
                    age >
                    durations[item.frame] + 90000) {

                    return reject(
                        item.frame +
                        ": CLOSED CANDLE STALE",
                        combined.details
                    );
                }

                if (item.abnormalVolatility) {

                    return reject(
                        item.frame +
                        ": ABNORMAL VOLATILITY",
                        combined.details
                    );
                }

                if (combined.bias ===
                    "BULLISH BIAS" &&
                    [
                        "Bearish Engulfing",
                        "Long Upper Wick"
                    ].includes(item.pattern)) {

                    return reject(
                        item.frame +
                        ": BEARISH REVERSAL WARNING",
                        combined.details
                    );
                }

                if (combined.bias ===
                    "BEARISH BIAS" &&
                    [
                        "Bullish Engulfing",
                        "Long Lower Wick"
                    ].includes(item.pattern)) {

                    return reject(
                        item.frame +
                        ": BULLISH REVERSAL WARNING",
                        combined.details
                    );
                }
            }

            return {

                ...combined,

                version: "11.1.0",

                engine:
                    "ORIN ADVANCED MULTI-TIMEFRAME",

                decision: combined.bias,

                reason:
                    "V11.0 + MULTI-TIMEFRAME FILTERS ALIGNED",

                multiTimeframeVerified: true,

                verifiedPrediction: false,

                entryAgeSeconds:
                    Math.floor(candleAge / 1000),

                entryWindowSeconds:
                    entryWindow / 1000,

                receivedDataSpreadSeconds:
                    Math.round(
                        (latestReceived -
                         oldestReceived) / 1000
                    ),

                rsi: base.rsi,

                macd: base.macd,

                atr: base.atr,

                support: base.support,

                resistance: base.resistance,

                voiceBN:
                    "অরিন মাল্টি টাইমফ্রেম বিশ্লেষণ। " +
                    input.symbol + "। " +
                    (
                        combined.bias ===
                        "BULLISH BIAS"
                        ? "ঊর্ধ্বমুখী প্রবণতা।"
                        : "নিম্নমুখী প্রবণতা।"
                    ) +
                    " এটি নিশ্চিত পূর্বাভাস নয়।",

                voiceEN:
                    "ORIN version eleven point one. " +
                    input.symbol + ". " +
                    combined.bias +
                    ". Technical agreement only. " +
                    "Not a confirmed prediction."
            };

        } catch (error) {

            return reject(
                error.message ||
                "MULTI-TIMEFRAME ANALYSIS ERROR"
            );
        }
    }

    window.OrinMultiFrame = Object.freeze({

        ...previous,

        version: "11.1.0",

        getFrames: getFrames,

        analyze: analyze

    });

    console.log(
        "ORIN AI V11.1 ENGINE LOADED"
    );

})();

/* END ORIN AI V11.1 */     
