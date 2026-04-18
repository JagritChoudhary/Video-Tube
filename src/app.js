import express from "express";
import cors from "cors"
import CookieParser from "cookie-parser"

const app = express()
//once app is designed only then we can mention middlewares, app.use() for precooked middleware

app.use(
    cors({
        origin:process.env.CORS_ORIGIN,
        credentials:true
    }
    )
)
//common middleware
app.use(express.json({limit:"16kb"}))  

app.use(express.urlencoded({extended: true,limit:"16kb"}))/


app.use(express.static("public"))
app.use(CookieParser())


//import routes
import healthcheckRouter from "./routes/healthcheck.routes.js";

import userRouter from "./routes/users.routes.js"
import { errorHandler } from "./middlewares/error.middlewares.js";

//routes 

app.use("/api/v1/healthcheck",healthcheckRouter)
app.use("/api/v1/users",userRouter)
// app.use(errorHandler())





export { app }