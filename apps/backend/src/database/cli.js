import { config } from "../../../../config.js";
import { createPool } from "./pool.js";
import { migrate, seedAuth, seedDemo } from "./migrate.js";
const pool = createPool(config.databaseUrl);
try {
  if (process.argv[2] === "seed") {
    await seedDemo(pool);
    console.log("Demo fixture ready");
  } else if (process.argv[2] === "seed-auth") {
    await seedAuth(pool);
    console.log("Development authentication accounts ready");
  } else {
    console.log("Migrations applied:", await migrate(pool));
  }
} finally {
  await pool.end();
}
