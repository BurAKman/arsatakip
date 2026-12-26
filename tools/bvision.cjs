// BVISION: tools/bvision.py icin sarmalayici. ornek bvision:2025-01-01_2025-06-30
const AV = require("../bot/av-cekirdek.js"), H = require("../hikaye-cekirdek.js"); require("child_process").execFileSync("python3", ["tools/bvision.py", process.env.C, ["BTC", "ETH", ...[...AV.MIDAS].filter(c => !H.HARIC.test(c) && c !== "BTC" && c !== "ETH")].join(",")], { stdio:"inherit" });
