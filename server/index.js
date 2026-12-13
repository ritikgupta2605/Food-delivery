import app from "./app.js";
import { connect, env } from "./config.js";
await connect();
app.listen(env.PORT || 5000, () => console.log("Food API ready"));
