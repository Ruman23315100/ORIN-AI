'use strict';

window.OrinAnalysis = (() => {

    const duration = {
        M1: 60000,
        M3: 180000,
        M5: 300000,
        M15: 900000,
        M30: 1800000,
        H1: 3600000,
        H4: 14400000
    };

    const last = a => a[a.length - 1];

    function ema(values, period) {
        const k = 2 / (period + 1);
        let current = values[0];

        return values.map((value, i) => {
            if (i > 0) {
                current = value * k +
                    current * (1 - k);
            }
            return current;
        });
    }

    function rsi(values, period = 14) {
        let gain = 0;
        let loss = 0;

        for (let i = 1; i <= period; i++) {
            const d = values[i] - values[i - 1];
            gain += Math.max(d, 0);
            loss += Math.max(-d, 0);
        }

        gain /= period;
        loss /= period;

        for (let i = period + 1;
            i < values.length; i++) {

            const d = values[i] - values[i - 1];

            gain = (
                gain * (period - 1) +
                Math.max(d, 0)
            ) / period;

            loss = (
                loss * (period - 1) +
                Math.max(-d, 0)
            ) / period;
        }

        if (gain === 0 && loss === 0) return 50;
        if (loss === 0) return 100;

        return 100 - 100 / (1 + gain / loss);
    }

    function macd(values) {
        const fast = ema(values, 12);
        const slow = ema(values, 26);

        const line = fast.map(
            (v, i) => v - slow[i]
        );

        const signal = ema(line, 9);

        return {
            line: last(line),
            signal: last(signal),
            histogram: last(line) - last(signal)
        };
    }

    function pattern(rows) {
        const a = rows[rows.length - 2];
        const b = last(rows);

        const o = b[1];
        const h = b[2];
        const l = b[3];
        const c = b[4];

        const body = Math.abs(c - o);
        const range = h - l;

        if (range <= 0) return 'Flat candle';

        if (body / range <= 0.1) {
            return 'Doji';
        }

        if (
            a[4] < a[1] &&
            c > o &&
            o <= a[4] &&
            c >= a[1]
        ) {
            return 'Bullish engulfing';
        }

        if (
            a[4] > a[1] &&
            c < o &&
            o >= a[4] &&
            c <= a[1]
        ) {
            return 'Bearish engulfing';
        }

        const lower = Math.min(o, c) - l;
        const upper = h - Math.max(o, c);

        if (
            lower >= body * 2 &&
            upper <= body
        ) {
            return 'Hammer shape';
        }

        if (
            upper >= body * 2 &&
            lower <= body
        ) {
            return 'Shooting star shape';
        }

        return 'No clear pattern';
    }

    function reject(reason) {
        return {
            success: false,
            bias: 'NO TRADE',
            reason: reason,
            voiceEN: 'No trade. ' + reason,
            voiceBN:
                'মার্কেট ডেটা নির্ভরযোগ্য নয়। ট্রেড থেকে বিরত থাকুন।'
        };
    }

    function analyze(data) {

        if (
            !data ||
            data.success !== true ||
            !['Binance Spot', 'Twelve Data']
                .includes(data.source)
        ) {
            return reject('Provider data required');
        }

        const interval = duration[data.timeframe];

        if (!interval) {
            return reject('Invalid timeframe');
        }

        const now = Date.now();
        const received = Number(data.receivedAt);

        if (
            !Number.isFinite(received) ||
            received > now + 5000 ||
            now - received > 90000
        ) {
            return reject('Market connection stale');
        }

        if (!Array.isArray(data.candles)) {
            return reject('No candle data');
        }

        const rows = data.candles
            .filter(r =>
                Array.isArray(r) &&
                r.length >= 5 &&
                r.slice(0, 5).every(v =>
                    v !== null &&
                    v !== '' &&
                    Number.isFinite(Number(v))
                )
            )
            .map(r => r.slice(0, 5).map(Number))
            .filter(r =>
                r[0] > 0 &&
                r[3] > 0 &&
                r[2] >= Math.max(r[1], r[4]) &&
                r[3] <= Math.min(r[1], r[4]) &&
                r[0] + interval <= now
            )
            .sort((a, b) => a[0] - b[0])
            .filter((r, i, a) =>
                i === 0 || r[0] !== a[i - 1][0]
            );

        if (rows.length < 60) {
            return reject(
                'Insufficient closed candles'
            );
        }

        const latest = last(rows);

        if (
            now - (latest[0] + interval) >
            interval + 90000
        ) {
            return reject(
                'Market candle data stale'
            );
        }

        const closes = rows.map(r => r[4]);

        const e9 = last(ema(closes, 9));
        const e21 = last(ema(closes, 21));
        const e50 = last(ema(closes, 50));

        const strength = rsi(closes);
        const momentum = macd(closes);
        const price = last(closes);

        const recent = rows.slice(-20, -1);

        const support = Math.min(
            ...recent.map(r => r[3])
        );

        const resistance = Math.max(
            ...recent.map(r => r[2])
        );

        const candle = pattern(rows);

        let trend = 'SIDEWAYS';
        let bias = 'NO TRADE';

        if (e9 > e21 && e21 > e50) {
            trend = 'BULLISH';
        }

        if (e9 < e21 && e21 < e50) {
            trend = 'BEARISH';
        }

        if (
            trend === 'BULLISH' &&
            strength > 50 &&
            strength < 70 &&
            momentum.histogram > 0 &&
            price > e9
        ) {
            bias = 'BULLISH BIAS';
        }

        if (
            trend === 'BEARISH' &&
            strength < 50 &&
            strength > 30 &&
            momentum.histogram < 0 &&
            price < e9
        ) {
            bias = 'BEARISH BIAS';
        }

        if (
            strength >= 70 ||
            strength <= 30 ||
            candle === 'Doji'
        ) {
            bias = 'NO TRADE';
        }

        const voiceEN =
            'ORIN analysis. ' +
            data.symbol + '. ' +
            data.timeframe + '. ' +
            bias + '. ' +
            'RSI ' + strength.toFixed(1) +
            '. This is not a confirmed prediction.';

        const directionBN =
            bias === 'BULLISH BIAS'
                ? 'ঊর্ধ্বমুখী প্রবণতা'
                : bias === 'BEARISH BIAS'
                ? 'নিম্নমুখী প্রবণতা'
                : 'ট্রেড থেকে বিরত থাকুন';

        const voiceBN =
            'অরিন মার্কেট বিশ্লেষণ। ' +
            data.symbol + '। ' +
            data.timeframe + '। ' +
            directionBN + '। ' +
            'আর এস আই ' +
            strength.toFixed(1) +
            '। এটি নিশ্চিত পূর্বাভাস নয়।';

        return {
            success: true,
            symbol: data.symbol,
            source: data.source,
            timeframe: data.timeframe,
            price: price,
            candleTime: latest[0],
            analyzedAt: now,
            ema9: e9,
            ema21: e21,
            ema50: e50,
            rsi: strength,
            macd: momentum,
            support: support,
            resistance: resistance,
            pattern: candle,
            trend: trend,
            bias: bias,
            voiceEN: voiceEN,
            voiceBN: voiceBN,
            engine: 'ORIN V4 Rule-Based Analysis',
            verifiedPrediction: false
        };
    }

    return Object.freeze({
        version: '4.0',
        analyze: analyze
    });

})();
/* ORIN AI V11.0 REAL MARKET INTELLIGENCE */

(function () {
    "use strict";

    const previous = window.OrinAnalysis;

    if (!previous ||
        typeof previous.analyze !== "function") {
        return;
    }

    const duration = {
        M1: 60000,
        M3: 180000,
        M5: 300000,
        M15: 900000,
        M30: 1800000,
        H1: 3600000,
        H4: 14400000
    };

    function analyze(data) {

        const base = previous.analyze(data);

        if (!base || !base.success) {
            return base;
        }

        const now = Date.now();
        const interval = duration[base.timeframe];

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
                r[3] > 0 &&
                r[2] >= Math.max(r[1], r[4]) &&
                r[3] <= Math.min(r[1], r[4]) &&
                r[0] + interval <= now
            )
            .sort((a, b) => a[0] - b[0])
            .filter((r, i, a) =>
                i === 0 ||
                r[0] !== a[i - 1][0]
            );

        const reasons = [];

        let bias = base.bias;

        function block(reason) {
            reasons.push(reason);
            bias = "NO TRADE";
        }

        const price = base.price;

        const current = rows[rows.length - 1];

        const open = current[1];
        const high = current[2];
        const low = current[3];
        const close = current[4];

        const range = high - low;
        const body = Math.abs(close - open);

        const upperWick =
            high - Math.max(open, close);

        const lowerWick =
            Math.min(open, close) - low;

        const trueRanges = [];

        for (let i = 1; i < rows.length; i++) {

            const r = rows[i];
            const previousClose = rows[i - 1][4];

            trueRanges.push(
                Math.max(
                    r[2] - r[3],
                    Math.abs(r[2] - previousClose),
                    Math.abs(r[3] - previousClose)
                )
            );
        }

        const recentTR = trueRanges.slice(-14);

        const atr = recentTR.reduce(
            (a, b) => a + b, 0
        ) / recentTR.length;

        const age = Math.max(
            0,
            now - (current[0] + interval)
        );

        const entryWindow = Math.min(
            60000,
            interval * 0.25
        );

        if (age > entryWindow) {
            block("LATE ENTRY - WAIT");
        }

        if (!Number.isFinite(atr) || atr <= 0) {
            block("INVALID VOLATILITY");
        }

        if (base.bias === "NO TRADE") {
            block("BASE CONDITIONS NOT ALIGNED");
        }

        if (base.trend === "SIDEWAYS") {
            block("SIDEWAYS MARKET");
        }

        if (range <= 0 ||
            body / range < 0.25) {
            block("WEAK CANDLE BODY");
        }

        if (base.rsi >= 68 ||
            base.rsi <= 32) {
            block("MOMENTUM EXHAUSTION");
        }

        if (atr > 0 &&
            range > atr * 2.5) {
            block("ABNORMAL CANDLE VOLATILITY");
        }

        if (atr > 0 &&
            Math.abs(price - base.ema9) >
                atr * 1.5) {
            block("EXTENDED PRICE MOVEMENT");
        }

        if (base.bias === "BULLISH BIAS") {

            if (range > 0 &&
                upperWick / range > 0.35) {
                block("UPPER WICK REJECTION");
            }

            if (close <= open) {
                block("BEARISH COUNTER CANDLE");
            }

            if (atr > 0 &&
                base.resistance >= price &&
                base.resistance - price <
                    atr * 0.5) {
                block("NEAR RESISTANCE");
            }

            if (base.pattern ===
                "Bearish engulfing" ||
                base.pattern ===
                "Shooting star shape") {
                block("BEARISH REVERSAL WARNING");
            }
        }

        if (base.bias === "BEARISH BIAS") {

            if (range > 0 &&
                lowerWick / range > 0.35) {
                block("LOWER WICK REJECTION");
            }

            if (close >= open) {
                block("BULLISH COUNTER CANDLE");
            }

            if (atr > 0 &&
                base.support <= price &&
                price - base.support <
                    atr * 0.5) {
                block("NEAR SUPPORT");
            }

            if (base.pattern ===
                "Bullish engulfing" ||
                base.pattern ===
                "Hammer shape") {
                block("BULLISH REVERSAL WARNING");
            }
        }

        const consecutive = rows.slice(-10);

        for (let i = 1;
             i < consecutive.length;
             i++) {

            const gap =
                consecutive[i][0] -
                consecutive[i - 1][0];

            if (gap !== interval) {
                block("RECENT CANDLE DATA GAP");
                break;
            }
        }

        const decision =
            bias === "NO TRADE"
                ? "WAIT / NO TRADE"
                : bias;

        const explanation = reasons.length
            ? reasons.join(" | ")
            : "Technical filters aligned";

        const directionBN =
            bias === "BULLISH BIAS"
                ? "ঊর্ধ্বমুখী প্রবণতা"
                : bias === "BEARISH BIAS"
                ? "নিম্নমুখী প্রবণতা"
                : "অপেক্ষা করুন। ট্রেড থেকে বিরত থাকুন।";

        return {
            ...base,

            bias: bias,
            decision: decision,

            engine:
                "ORIN V11.0 Real Market Intelligence",

            intelligenceVersion: "11.0.0",

            atr: atr,

            candleAgeSeconds:
                Math.floor(age / 1000),

            entryWindowSeconds:
                entryWindow / 1000,

            candleBodyRatio:
                range > 0 ? body / range : 0,

            upperWickRatio:
                range > 0 ? upperWick / range : 0,

            lowerWickRatio:
                range > 0 ? lowerWick / range : 0,

            riskReasons: reasons,

            reason: explanation,

            technicalFiltersPassed:
                reasons.length === 0,

            verifiedPrediction: false,

            multiTimeframeVerified: false,

            voiceEN:
                "ORIN version eleven. " +
                base.symbol + ". " +
                base.timeframe + ". " +
                decision + ". " +
                explanation +
                ". Not a confirmed prediction.",

            voiceBN:
                "অরিন ইন্টেলিজেন্স। " +
                base.symbol + "। " +
                base.timeframe + "। " +
                directionBN +
                "। এটি নিশ্চিত পূর্বাভাস নয়।"
        };
    }

    window.OrinAnalysis = Object.freeze({
        ...previous,
        version: "11.0.0",
        analyze: analyze
    });

})();

/* END ORIN AI V11.0 */
