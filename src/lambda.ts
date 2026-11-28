import serverless from "serverless-http"
import { createAppForStage } from "@/app"

export const handler = serverless(createAppForStage(process.env.STAGE))
