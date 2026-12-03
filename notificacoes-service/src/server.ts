import express from "express";
import dotenv from "dotenv";
import notificacoesRoutes from "./routes/notificacoes.routes.js";
import { correlationMiddleware } from "./middlewares/correlation.middleware.js";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3002;

app.use(express.json());
app.use(correlationMiddleware);
app.use(notificacoesRoutes);

app.listen(PORT, () => {
  console.log(`[notificacoes-service] Executando na porta ${PORT}`);
});