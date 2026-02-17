const logs: string[] = [];
const MAX_LOGS = 100;

const logger = {
  info: (message: string, ...args: unknown[]) => {
    const logMessage = `[INFO] ${new Date().toISOString()}: ${message}`;
    console.log(logMessage, ...args);
    addLog(logMessage);
  },
  error: (message: string, ...args: unknown[]) => {
    const logMessage = `[ERROR] ${new Date().toISOString()}: ${message}`;
    console.error(logMessage, ...args);
    addLog(logMessage);
  },
};

function addLog(message: string) {
  logs.push(message);
  if (logs.length > MAX_LOGS) {
    logs.shift();
  }
}

export function getLogs() {
  return logs;
}

export default logger;
