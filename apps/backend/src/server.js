import { config } from "../../../config.js";
import { createApp } from "./app.js";
import { createPool } from "./database/pool.js";

if (config.nodeEnv === "production" && !config.authSecret) {
  throw new Error("AUTH_SECRET is required in production");
}
const pool = createPool(config.databaseUrl);
const server = createApp({ pool, authConfig: config }).listen(
  config.apiPort,
  config.host,
);
server.once("listening", () => {
  console.log(
    JSON.stringify({
      event: "listening",
      host: config.host,
      port: config.apiPort,
    }),
  );
});
server.on("error", (error) => {
  console.error(
    JSON.stringify({ event: "startup_error", message: error.message }),
  );
  process.exitCode = 1;
});
