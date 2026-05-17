function formatLog(level, message, meta) {
    const timestamp = new Date().toISOString();
    const metaStr = meta ? " " + JSON.stringify(meta) : "";
    const color = {
        INFO: "\x1b[36m", // cyan
        SUCCESS: "\x1b[32m", // green
        ERROR: "\x1b[31m", // red
        WARN: "\x1b[33m", // yellow
    }[level];
    const reset = "\x1b[0m";
    return `${color}[${timestamp}] [${level}]${reset} ${message}${metaStr}`;
}
export const logger = {
    info: (message, meta) => console.log(formatLog("INFO", message, meta)),
    success: (message, meta) => console.log(formatLog("SUCCESS", message, meta)),
    error: (message, meta) => console.error(formatLog("ERROR", message, meta)),
    warn: (message, meta) => console.warn(formatLog("WARN", message, meta)),
};
