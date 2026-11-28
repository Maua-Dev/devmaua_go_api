import { createAppForStage } from "@/app"

const port = Number(process.env.PORT ?? 3000)
const stage = process.env.STAGE
const app = createAppForStage(stage)

const onListen = () => console.log(`API disponível na porta ${port}.`)
if (stage === "LOCAL") {
  app.listen(port, "127.0.0.1", onListen)
} else {
  app.listen(port, onListen)
}
